/**
 * Прямой read-доступ к базе RavaVPN-bot (Postgres) из мини-приложения.
 *
 * Схемой владеет бот (SQLAlchemy), поэтому здесь только SQL-запросы к
 * таблицам users / subscriptions / payments / plans / settings.
 * Никаких миграций и записи в чужие таблицы, кроме payments (создание
 * платежа из мини-аппа).
 */

import pg from 'pg';
import {
	DEFAULT_CATALOG,
	type CustomStep,
	type PlanId,
	type TariffCatalog,
} from '$lib/tariffs';

const { Pool } = pg;

export interface BotUserRow {
	id: string;
	username: string | null;
	is_banned: boolean;
	referral_balance: number;
	wallet_balance: number;
	referral_code: string | null;
	invited_count: number;
}

export interface BotSubscriptionRow {
	plan: string;
	status: string;
	/** Лимит устройств; null — колонки ещё нет в базе бота. */
	devices: number | null;
	started_at_ms: number | null;
	expires_at_ms: number;
}

export interface BotPlanRow {
	key: string;
	name: string;
	days: number;
	price: number;
	is_active: boolean;
	sort: number;
}

export interface BotPaymentRow {
	id: number;
	user_id: string;
	amount: string;
	kind: string;
	order_id: string | null;
	provider: string;
	platega_id: string | null;
	rollypay_id: string | null;
	status: string;
	meta: string | null;
	created_at_ms: number;
}

export interface ActiveTrafficPlanRow {
	user_id: string;
	expires_at_ms: number;
	meta: string | null;
}

export function botDbEnabled(): boolean {
	return Boolean(process.env.BOT_DATABASE_URL);
}

const globalForDb = globalThis as unknown as { ravaBotPool?: pg.Pool };

function needsSsl(url: string): boolean {
	if (/sslmode=(require|verify-ca|verify-full)/i.test(url)) return true;
	try {
		return /neon\.tech|supabase\.co|render\.com/i.test(new URL(url).hostname);
	} catch {
		return false;
	}
}

function pool(): pg.Pool {
	if (globalForDb.ravaBotPool) return globalForDb.ravaBotPool;

	const url = process.env.BOT_DATABASE_URL;
	if (!url) throw new Error('BOT_DATABASE_URL не настроен');

	globalForDb.ravaBotPool = new Pool({
		connectionString: url,
		max: 4,
		idleTimeoutMillis: 20_000,
		connectionTimeoutMillis: 5_000,
		...(needsSsl(url) ? { ssl: { rejectUnauthorized: false } } : {}),
	});
	return globalForDb.ravaBotPool;
}

async function query<T extends pg.QueryResultRow>(
	sql: string,
	values: unknown[] = [],
): Promise<T[]> {
	const result = await pool().query<T>(sql, values);
	return result.rows;
}

/** Ошибка «колонки ещё нет» (бот не применил миграцию). */
function isMissingColumn(error: unknown): boolean {
	const code = (error as { code?: string } | null)?.code;
	return code === '42703' || code === 'P2022';
}

/** Ошибка «таблицы ещё нет» (бот не применил миграцию). */
function isMissingTable(error: unknown): boolean {
	const code = (error as { code?: string } | null)?.code;
	return code === '42P01' || code === 'P2021';
}

/**
 * Лениво создаёт колонку кошелька. Бот применяет ту же миграцию при
 * старте, но мини-апп может обновиться раньше — тогда баланс просто
 * будет нулевым, а не сломает сессию.
 */
let walletColumnChecked = false;
export async function ensureWalletColumn(): Promise<void> {
	if (walletColumnChecked || !botDbEnabled()) return;
	// Пробуем один раз за жизнь процесса: повторять DDL на каждый запрос
	// бессмысленно, а бот всё равно применит миграцию при старте.
	walletColumnChecked = true;
	try {
		await query(
			`alter table users add column if not exists wallet_balance numeric(10,2) not null default 0`,
		);
	} catch (error) {
		console.warn('[botdb] wallet column unavailable:', (error as Error).message);
	}
}

export async function getBotUser(tgId: string): Promise<BotUserRow | null> {
	await ensureWalletColumn();
	try {
		const rows = await query<BotUserRow>(
			`select id::text as id, username, coalesce(is_banned, false) as is_banned,
			        coalesce(referral_balance, 0)::float8 as referral_balance,
			        coalesce(wallet_balance, 0)::float8 as wallet_balance,
			        referral_code,
			        (select count(*) from users invited where invited.invited_by = users.id)::int
			          as invited_count
			   from users where id = $1 limit 1`,
			[tgId],
		);
		return rows[0] ?? null;
	} catch (error) {
		if (!isMissingColumn(error)) throw error;
		// Реферальных колонок ещё нет в базе — отдаём пользователя без них.
		const rows = await query<
			Omit<BotUserRow, 'referral_code' | 'invited_count' | 'wallet_balance'>
		>(
			`select id::text as id, username, coalesce(is_banned, false) as is_banned,
			        coalesce(referral_balance, 0)::float8 as referral_balance
			   from users where id = $1 limit 1`,
			[tgId],
		);
		return rows[0]
			? { ...rows[0], referral_code: null, invited_count: 0, wallet_balance: 0 }
			: null;
	}
}

/**
 * Последняя подписка (включая истёкшие). Даты отдаём в epoch-ms,
 * чтобы не зависеть от таймзоны Postgres и парсинга `timestamp without tz`.
 */
export async function getLatestSubscription(tgId: string): Promise<BotSubscriptionRow | null> {
	const base = `select plan, status,
	                     (extract(epoch from started_at) * 1000)::float8 as started_at_ms,
	                     (extract(epoch from expires_at) * 1000)::float8 as expires_at_ms`;
	const tail = `from subscriptions where user_id = $1 and status <> 'cancelled'
	              order by expires_at desc limit 1`;

	try {
		const rows = await query<BotSubscriptionRow>(`${base}, devices ${tail}`, [tgId]);
		return rows[0] ?? null;
	} catch (error) {
		if (!isMissingColumn(error)) throw error;
		// Колонки devices/started_at появляются миграцией бота — читаем минимум.
		const rows = await query<Omit<BotSubscriptionRow, 'devices' | 'started_at_ms'>>(
			`select plan, status,
			        (extract(epoch from expires_at) * 1000)::float8 as expires_at_ms
			   from subscriptions where user_id = $1 and status <> 'cancelled'
			  order by expires_at desc limit 1`,
			[tgId],
		);
		return rows[0] ? { ...rows[0], devices: null, started_at_ms: null } : null;
	}
}

/* ─────────────────── Флаги платёжных шлюзов ─────────────────── */

export interface PaymentProviderFlags {
	plategaEnabled: boolean;
	rollypayEnabled: boolean;
}

/** Флаги шлюзов из таблицы settings базы бота. */
export async function getPaymentProviderFlags(): Promise<PaymentProviderFlags> {
	const defaults: PaymentProviderFlags = { plategaEnabled: true, rollypayEnabled: false };
	if (!botDbEnabled()) return defaults;
	try {
		const rows = await query<{ platega_enabled: boolean | null; rollypay_enabled: boolean | null }>(
			`select platega_enabled, rollypay_enabled from settings where id = 1 limit 1`,
		);
		const row = rows[0];
		if (!row) return defaults;
		return {
			plategaEnabled: row.platega_enabled ?? true,
			rollypayEnabled: row.rollypay_enabled ?? false,
		};
	} catch (error) {
		if (isMissingTable(error) || isMissingColumn(error)) return defaults;
		console.warn('[botdb] payment flags unavailable:', (error as Error).message);
		return defaults;
	}
}

/* ─────────────────────── Пробный период ─────────────────────── */

export interface TrialSettings {
	enabled: boolean;
	days: number;
}

/**
 * Настройки пробного периода из админки бота (`settings`).
 * Если таблицы/колонок ещё нет — используем значения бота по умолчанию.
 */
export async function getTrialSettings(): Promise<TrialSettings> {
	if (!botDbEnabled()) return { enabled: false, days: 0 };

	try {
		const rows = await query<{ trial_enabled: boolean; trial_days: number }>(
			`select coalesce(trial_enabled, true) as trial_enabled,
			        coalesce(trial_days, 3) as trial_days
			   from settings where id = 1 limit 1`,
		);
		const row = rows[0];
		const days = Math.min(365, Math.max(0, Math.round(Number(row?.trial_days ?? 3))));
		return { enabled: row?.trial_enabled ?? true, days };
	} catch (error) {
		if (isMissingTable(error) || isMissingColumn(error)) {
			return { enabled: true, days: 3 };
		}
		throw error;
	}
}

/**
 * Выдаёт пробную подписку только тем, у кого ещё не было ни одной
 * подписки (включая истёкшие и отменённые). Проверка и вставка идут
 * в одной транзакции с advisory-lock, поэтому параллельные запросы
 * не создадут два триала.
 */
export async function createTrialSubscription(
	tgId: string,
	username: string | null,
	days: number,
): Promise<BotSubscriptionRow | null> {
	if (!botDbEnabled() || days <= 0) return null;

	// Платежи и подписки ссылаются на users.id — заводим пользователя.
	await ensureBotUser(tgId, username);

	const client = await pool().connect();
	try {
		await client.query('begin');
		await client.query('select pg_advisory_xact_lock($1::bigint)', [tgId]);

		const existing = await client.query('select 1 from subscriptions where user_id = $1 limit 1', [
			tgId,
		]);
		if (existing.rowCount) {
			await client.query('rollback');
			// Параллельный запрос уже выдал триал — показываем его.
			return getLatestSubscription(tgId);
		}

		const inserted = await client.query<BotSubscriptionRow>(
			`insert into subscriptions (user_id, plan, status, expires_at)
			 values ($1, '3d', 'active', now() + ($2::int * interval '1 day'))
			 returning plan, status, devices,
			           (extract(epoch from started_at) * 1000)::float8 as started_at_ms,
			           (extract(epoch from expires_at) * 1000)::float8 as expires_at_ms`,
			[tgId, days],
		);
		await client.query('commit');
		return inserted.rows[0] ?? null;
	} catch (error) {
		await client.query('rollback').catch(() => undefined);
		throw error;
	} finally {
		client.release();
	}
}

export async function getPlan(key: string): Promise<BotPlanRow | null> {
	const rows = await query<BotPlanRow>(
		`select key, name, days, price::float8 as price,
		        coalesce(is_active, true) as is_active, coalesce(sort, 0) as sort
		   from plans where key = $1 limit 1`,
		[key],
	);
	return rows[0] ?? null;
}

/* ─────────────────── Тарифы мини-приложения из БД бота ─────────────────── */

interface MiniappTariffRow {
	key: string;
	name: string;
	monthly_price: string;
	base_gb: number | null;
	lte_gb: number | null;
	devices: number;
	servers: number;
	bonus: string | null;
	image: string;
	device_price: string;
	traffic_steps: string | null;
	lte_steps: string | null;
	is_active: boolean;
}

function parseSteps(raw: string | null, fallback: CustomStep[]): CustomStep[] {
	if (!raw) return fallback;
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (
			Array.isArray(parsed) &&
			parsed.length > 0 &&
			parsed.every(
				(step) =>
					step &&
					typeof step === 'object' &&
					typeof (step as CustomStep).label === 'string' &&
					typeof (step as CustomStep).add === 'number',
			)
		) {
			return parsed as CustomStep[];
		}
	} catch {
		// повреждённый JSON — используем значения по умолчанию
	}
	return fallback;
}

function finite(value: string | number, fallback: number): number {
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Каталог тарифов из таблицы `miniapp_tariffs` (её правит админ бота).
 * Если таблицы ещё нет или она пустая, возвращаем значения по умолчанию —
 * мини-апп продолжает работать до применения миграции бота.
 */
export async function getMiniappCatalog(): Promise<TariffCatalog> {
	if (!botDbEnabled()) return DEFAULT_CATALOG;

	let rows: MiniappTariffRow[];
	try {
		rows = await query<MiniappTariffRow>(
			`select key, name, monthly_price::text as monthly_price,
			        base_gb, lte_gb, coalesce(devices, 1) as devices,
			        coalesce(servers, 1) as servers, bonus, image,
			        coalesce(device_price, 0)::text as device_price,
			        traffic_steps, lte_steps,
			        coalesce(is_active, true) as is_active
			   from miniapp_tariffs
			  order by sort asc`,
		);
	} catch (error) {
		if (isMissingTable(error)) return DEFAULT_CATALOG;
		throw error;
	}

	if (!rows.length) return DEFAULT_CATALOG;

	const plans = { ...DEFAULT_CATALOG.plans };
	const custom = {
		...DEFAULT_CATALOG.custom,
		traffic: [...DEFAULT_CATALOG.custom.traffic],
		lte: [...DEFAULT_CATALOG.custom.lte],
	};

	for (const row of rows) {
		if (row.key === 'CUSTOM') {
			custom.base = finite(row.monthly_price, custom.base);
			custom.deviceMax = row.devices || custom.deviceMax;
			custom.devicePrice = finite(row.device_price, custom.devicePrice);
			custom.servers = row.servers || custom.servers;
			custom.traffic = parseSteps(row.traffic_steps, custom.traffic);
			custom.lte = parseSteps(row.lte_steps, custom.lte);
			continue;
		}

		if (row.key in plans) {
			const id = row.key as Exclude<PlanId, 'CUSTOM'>;
			const fallback = plans[id];
			plans[id] = {
				id,
				monthly: finite(row.monthly_price, fallback.monthly),
				baseGb: row.base_gb,
				lteGb: row.lte_gb,
				devices: row.devices || fallback.devices,
				servers: row.servers || fallback.servers,
				bonus: row.bonus ?? undefined,
				image: row.image || fallback.image,
			};
		}
	}

	return { plans, custom };
}

/* ─────────────────────────── Промокоды ─────────────────────────── */

export interface AppliedPromo {
	code: string;
	kind: string;
	value: number;
}

export interface PromoCheck {
	ok: boolean;
	promo?: AppliedPromo;
	error?: string;
}

interface PromoRow {
	code: string;
	kind: string;
	value: string;
	plan_keys: string | null;
	max_uses: number;
	used_count: number;
	per_user_limit: number;
	is_active: boolean;
	expires_at_ms: number | null;
}

const PROMO_SELECT = `select code, kind, coalesce(value, 0)::text as value, plan_keys,
	coalesce(max_uses, 0) as max_uses,
	coalesce(used_count, 0) as used_count,
	coalesce(per_user_limit, 1) as per_user_limit,
	coalesce(is_active, true) as is_active,
	(extract(epoch from expires_at) * 1000)::float8 as expires_at_ms
   from promo_codes`;

function promoError(promo: PromoRow | undefined, planKey: string): string | null {
	if (!promo || !promo.is_active) return 'Промокод не найден или отключён';
	if (promo.expires_at_ms && Number(promo.expires_at_ms) < Date.now()) {
		return 'Срок действия промокода истёк';
	}
	if (promo.max_uses && promo.used_count >= promo.max_uses) {
		return 'Промокод больше не действует';
	}
	if (promo.plan_keys) {
		const allowed = promo.plan_keys
			.split(',')
			.map((value) => value.trim())
			.filter(Boolean);
		if (!allowed.includes(planKey)) return 'Промокод не действует для этого тарифа';
	}
	return null;
}

async function promoUserUsed(code: string, tgId: string): Promise<number> {
	const rows = await query<{ count: string }>(
		`select count(*)::text as count from promo_redemptions
		  where code = $1 and user_id = $2
		    and (status = 'paid'
		         or (status = 'pending' and created_at > now() - interval '1 hour'))`,
		[code, tgId],
	);
	return Number(rows[0]?.count ?? 0);
}

/** Проверяет промокод без списания использования. */
export async function validatePromo(
	code: string,
	tgId: string,
	planKey: string,
): Promise<PromoCheck> {
	const normalized = code.trim().toUpperCase();
	if (!normalized) return { ok: false, error: 'Пустой промокод' };
	if (!botDbEnabled()) return { ok: false, error: 'Промокоды временно недоступны' };

	try {
		const rows = await query<PromoRow>(`${PROMO_SELECT} where code = $1 limit 1`, [normalized]);
		const promo = rows[0];
		const error = promoError(promo, planKey);
		if (error || !promo) return { ok: false, error: error ?? 'Промокод не найден' };

		if (promo.per_user_limit > 0) {
			const used = await promoUserUsed(normalized, tgId);
			if (used >= promo.per_user_limit) return { ok: false, error: 'Вы уже использовали этот промокод' };
		}
		return {
			ok: true,
			promo: { code: promo.code, kind: promo.kind, value: finite(promo.value, 0) },
		};
	} catch (error) {
		if (isMissingTable(error)) return { ok: false, error: 'Промокоды временно недоступны' };
		throw error;
	}
}

/** Атомарно резервирует промокод под заказ. */
export async function reservePromo(
	code: string,
	tgId: string,
	planKey: string,
	orderId: string,
): Promise<boolean> {
	const normalized = code.trim().toUpperCase();
	const client = await pool().connect();
	try {
		await client.query('begin');
		const result = await client.query<PromoRow>(
			`${PROMO_SELECT} where code = $1 for update`,
			[normalized],
		);
		const promo = result.rows[0];
		if (promoError(promo, planKey)) {
			await client.query('rollback');
			return false;
		}
		if (promo.per_user_limit > 0) {
			const used = await client.query<{ count: string }>(
				`select count(*)::text as count from promo_redemptions
				  where code = $1 and user_id = $2
				    and (status = 'paid'
				         or (status = 'pending' and created_at > now() - interval '1 hour'))`,
				[normalized, tgId],
			);
			if (Number(used.rows[0]?.count ?? 0) >= promo.per_user_limit) {
				await client.query('rollback');
				return false;
			}
		}
		await client.query(
			`insert into promo_redemptions (code, user_id, order_id, status)
			 values ($1, $2, $3, 'pending')`,
			[normalized, tgId, orderId],
		);
		await client.query(
			`update promo_codes set used_count = coalesce(used_count, 0) + 1 where code = $1`,
			[normalized],
		);
		await client.query('commit');
		return true;
	} catch {
		await client.query('rollback').catch(() => undefined);
		return false;
	} finally {
		client.release();
	}
}

/** Освобождает резерв, если платёж не создался. */
export async function releasePromo(orderId: string): Promise<void> {
	const client = await pool().connect();
	try {
		await client.query('begin');
		const result = await client.query<{ code: string; status: string }>(
			`select code, status from promo_redemptions where order_id = $1 for update`,
			[orderId],
		);
		const redemption = result.rows[0];
		if (redemption?.status === 'pending') {
			await client.query(
				`update promo_redemptions set status = 'failed' where order_id = $1`,
				[orderId],
			);
			await client.query(
				`update promo_codes set used_count = greatest(0, coalesce(used_count, 0) - 1)
				  where code = $1`,
				[redemption.code],
			);
		}
		await client.query('commit');
	} catch {
		await client.query('rollback').catch(() => undefined);
	} finally {
		client.release();
	}
}

/**
 * Гарантирует строку пользователя в базе бота.
 *
 * Мини-апп могут открыть до `/start` (кнопка меню), а платежи и подписки
 * ссылаются на users.id. Заводим минимальную запись, не затирая данные,
 * которые уже мог сохранить бот.
 */
export async function ensureBotUser(tgId: string, username: string | null): Promise<void> {
	await query(
		`insert into users (id, username, is_banned, referral_balance, referral_spent)
		 values ($1, $2, false, 0, 0)
		 on conflict (id) do update
		    set username = coalesce(excluded.username, users.username),
		        last_active = now()`,
		[tgId, username],
	);
}

export interface CreatePaymentInput {
	tgId: string;
	amount: number;
	planKey: string;
	devices: number;
	paymentMethod: string;
	planId: string;
	months: number;
	trafficGb?: number | null;
	lteGb?: number | null;
	promoCode?: string;
	unlimited?: boolean;
	provider?: string;
	gift?: boolean;
}

export async function createPayment(
	input: CreatePaymentInput,
): Promise<{ id: number; orderId: string }> {
	const orderId = crypto.randomUUID();
	const provider = input.provider || 'platega';
	const meta = JSON.stringify({
		plan_key: input.planKey,
		devices: input.devices,
		payment_method: input.paymentMethod,
		plan_id: input.planId,
		months: input.months,
		provider,
		...(input.trafficGb !== undefined ? { traffic_gb: input.trafficGb } : {}),
		...(input.lteGb !== undefined ? { lte_gb: input.lteGb } : {}),
		...(input.promoCode ? { promo_code: input.promoCode } : {}),
		...(input.unlimited ? { unlimited: true } : {}),
		...(input.gift ? { gift: true } : {}),
		source: 'miniapp',
	});

	const rows = await query<{ id: number }>(
		`insert into payments (user_id, amount, kind, order_id, provider, status, meta)
		 values ($1, $2, 'subscription', $3, $4::text, 'pending', $5::text)
		 returning id`,
		[input.tgId, input.amount, orderId, provider, meta],
	);

	return { id: Number(rows[0].id), orderId };
}

/** Atomically reserve a paid gift for its first claimant. */
export async function claimGift(orderId: string, recipientId: string): Promise<BotPaymentRow | null> {
	const rows = await query<BotPaymentRow>(
		`update payments
		    set meta = jsonb_set(coalesce(meta::jsonb, '{}'::jsonb), '{gift_claimed_by}', to_jsonb($2::text), true)::text
		  where order_id = $1 and status = 'paid'
	    and coalesce((meta::jsonb ->> 'gift')::boolean, false) = true
	    and meta::jsonb ->> 'gift_claimed_by' is null
	  returning id, user_id::text as user_id, amount::text as amount, kind, order_id,
	            coalesce(provider, 'platega') as provider, platega_id, rollypay_id, status, meta,
	            (extract(epoch from created_at) * 1000)::float8 as created_at_ms`,
		[orderId, recipientId],
	);
	return rows[0] ?? null;
}

/**
 * Помечает платёж созданным у провайдера. ID сохраняется в колонку
 * нужного шлюза: platega_id для platega, rollypay_id для rollypay.
 * Если миграция бота ещё не применена — откатываемся к старой схеме.
 */
export async function markPaymentCreated(
	id: number,
	provider: string,
	externalId: string | null,
): Promise<void> {
	try {
		await query(
			`update payments
			    set status = 'created',
			        provider = $2::text,
			        platega_id = case when $2::text = 'platega' then coalesce($3::text, platega_id::text) else platega_id end,
			        rollypay_id = case when $2::text = 'rollypay' then coalesce($3::text, rollypay_id::text) else rollypay_id end
			  where id = $1`,
			[id, provider, externalId],
		);
	} catch (error) {
		if (!isMissingColumn(error)) throw error;
		await query(
			`update payments set status = 'created', platega_id = coalesce($2::text, platega_id::text)
			  where id = $1`,
			[id, provider === 'platega' ? externalId : null],
		);
	}
}

export async function markPaymentFailed(id: number): Promise<void> {
	await query(`update payments set status = 'failed' where id = $1 and status <> 'paid'`, [id]);
}

export async function getPaymentByOrderId(orderId: string): Promise<BotPaymentRow | null> {
	const rows = await query<BotPaymentRow>(
		`select id, user_id::text as user_id, amount::text as amount, kind,
		        order_id, coalesce(provider, 'platega') as provider,
		        platega_id, rollypay_id, status, meta,
		        (extract(epoch from created_at) * 1000)::float8 as created_at_ms
		   from payments where order_id = $1 limit 1`,
		[orderId],
	);
	return rows[0] ?? null;
}

/** Платёж Rollypay по order_id или внешнему payment_id. */
export async function findRollypayPayment(
	orderId: string | null,
	paymentId: string | null,
): Promise<BotPaymentRow | null> {
	const conditions: string[] = [];
	const values: unknown[] = [];
	if (orderId) {
		values.push(orderId);
		conditions.push(`order_id = $${values.length}`);
	}
	if (paymentId) {
		values.push(paymentId);
		conditions.push(`rollypay_id = $${values.length}::text`);
	}
	if (!conditions.length) return null;
	const rows = await query<BotPaymentRow>(
		`select id, user_id::text as user_id, amount::text as amount, kind,
		        order_id, coalesce(provider, 'platega') as provider,
		        platega_id, rollypay_id, status, meta,
		        (extract(epoch from created_at) * 1000)::float8 as created_at_ms
		   from payments
		  where provider = 'rollypay' and (${conditions.join(' or ')})
		  order by created_at desc limit 1`,
		values,
	);
	return rows[0] ?? null;
}

/** Платёж Platega по order_id или внешнему transaction id. */
export async function findPlategaPayment(
	orderId: string | null,
	paymentId: string | null,
): Promise<BotPaymentRow | null> {
	const conditions: string[] = [];
	const values: unknown[] = [];
	if (orderId) {
		values.push(orderId);
		conditions.push(`order_id = $${values.length}`);
	}
	if (paymentId) {
		values.push(paymentId);
		conditions.push(`platega_id = $${values.length}::text`);
	}
	if (!conditions.length) return null;
	const rows = await query<BotPaymentRow>(
		`select id, user_id::text as user_id, amount::text as amount, kind,
		        order_id, coalesce(provider, 'platega') as provider,
		        platega_id, rollypay_id, status, meta,
		        (extract(epoch from created_at) * 1000)::float8 as created_at_ms
		   from payments
		  where coalesce(provider, 'platega') = 'platega' and (${conditions.join(' or ')})
		  order by created_at desc limit 1`,
		values,
	);
	return rows[0] ?? null;
}

/** Атомарно переводит платёж Platega в paid (только при первом переходе). */
export async function markPlategaPaymentPaid(
	id: number,
	plategaId: string | null,
): Promise<boolean> {
	const rows = await query<{ id: number }>(
		`update payments
		    set status = 'paid', platega_id = coalesce($2::text, platega_id::text)
		  where id = $1 and status <> 'paid'
		  returning id`,
		[id, plategaId],
	);
	return rows.length > 0;
}

/** Переводит платёж Platega в failed. */
export async function markPlategaPaymentFailed(
	id: number,
	plategaId: string | null,
): Promise<void> {
	await query(
		`update payments
		    set status = 'failed', platega_id = coalesce($2::text, platega_id::text)
		  where id = $1 and status <> 'failed'`,
		[id, plategaId],
	);
}

/**
 * Атомарно переводит платёж в paid. Возвращает true только при первом
 * переходе — повторный колбэк не выдаст товар дважды.
 */
export async function markPaymentPaid(
	id: number,
	rollypayId: string | null,
): Promise<boolean> {
	const rows = await query<{ id: number }>(
		`update payments
		    set status = 'paid', rollypay_id = coalesce($2::text, rollypay_id::text)
		  where id = $1 and status <> 'paid'
		  returning id`,
		[id, rollypayId],
	);
	return rows.length > 0;
}

/** Переводит платёж Rollypay в failed. */
export async function markRollypayPaymentFailed(
	id: number,
	rollypayId: string | null,
): Promise<void> {
	await query(
		`update payments
		    set status = 'failed', rollypay_id = coalesce($2::text, rollypay_id::text)
		  where id = $1 and status <> 'failed'`,
		[id, rollypayId],
	);
}

/** Зачисляет пополнение на кошелёк пользователя. */
export async function creditWallet(tgId: string, amount: number): Promise<void> {
	if (!Number.isFinite(amount) || amount <= 0) return;
	await ensureWalletColumn();
	await query(
		`update users set wallet_balance = coalesce(wallet_balance, 0) + $2 where id = $1`,
		[tgId, amount],
	);
}

/** Синхронизирует статус промокода с исходом платежа. */
export async function setPromoStatus(
	orderId: string | null | undefined,
	status: 'paid' | 'failed',
): Promise<void> {
	if (!orderId) return;
	try {
		if (status === 'paid') {
			await query(
				`update promo_redemptions set status = 'paid'
				  where order_id = $1 and status <> 'paid'`,
				[orderId],
			);
			return;
		}
		const rows = await query<{ code: string }>(
			`update promo_redemptions set status = 'failed'
			  where order_id = $1 and status = 'pending'
			  returning code`,
			[orderId],
		);
		for (const row of rows) {
			await query(
				`update promo_codes set used_count = greatest(0, coalesce(used_count, 0) - 1)
				  where code = $1`,
				[row.code],
			);
		}
	} catch (error) {
		console.warn('[botdb] promo sync skipped:', (error as Error).message);
	}
}

/** Создаёт активную подписку с накоплением срока. */
export async function createPaidSubscription(
	tgId: string,
	planKey: string,
	devices: number,
	days: number,
): Promise<Date> {
	const current = await query<{ expires_at_ms: number | null }>(
		`select (extract(epoch from max(expires_at)) * 1000)::float8 as expires_at_ms
		   from subscriptions
		  where user_id = $1 and status <> 'cancelled' and expires_at > now()`,
		[tgId],
	);
	const base = Math.max(Date.now(), Number(current[0]?.expires_at_ms ?? 0) || 0);
	const expiresAt = new Date(base + days * 86_400_000);
	// Колонка timestamp without time zone: передаём наивный UTC.
	const expiresAtSql = expiresAt.toISOString().replace('T', ' ').replace('Z', '');
	try {
		await query(
			`insert into subscriptions (user_id, plan, status, devices, expires_at)
			 values ($1, $2, 'active', $3, $4)`,
			[tgId, planKey, devices, expiresAtSql],
		);
	} catch (error) {
		if (!isMissingColumn(error)) throw error;
		await query(
			`insert into subscriptions (user_id, plan, status, expires_at)
			 values ($1, $2, 'active', $3)`,
			[tgId, planKey, expiresAtSql],
		);
	}
	return expiresAt;
}

/** Метаданные последнего оплаченного платежа (тариф мини-аппа). */
export async function getLatestPaidMeta(tgId: string): Promise<Record<string, unknown> | null> {
	const rows = await query<{ meta: string | null }>(
		`select meta from payments
		  where user_id = $1 and status = 'paid' and kind = 'subscription'
		  order by created_at desc limit 1`,
		[tgId],
	);
	if (!rows[0]?.meta) return null;
	try {
		return JSON.parse(rows[0].meta) as Record<string, unknown>;
	} catch {
		return null;
	}
}

/** Active users with the metadata from their latest paid subscription. */
export async function getActiveTrafficPlans(): Promise<ActiveTrafficPlanRow[]> {
	return query<ActiveTrafficPlanRow>(
		`select distinct on (s.user_id)
		        s.user_id::text as user_id,
		        (extract(epoch from s.expires_at) * 1000)::float8 as expires_at_ms,
	        p.meta
	   from subscriptions s
	   left join lateral (
	        select meta from payments
	         where user_id = s.user_id and status = 'paid' and kind = 'subscription'
	         order by created_at desc limit 1
	   ) p on true
	  where s.status = 'active' and s.expires_at > now()
	  order by s.user_id, s.expires_at desc`,
	);
}

/** Последние платежи пользователя — для экрана истории. */
export async function getPayments(tgId: string, limit = 30): Promise<BotPaymentRow[]> {
	return query<BotPaymentRow>(
		`select id, user_id::text as user_id, amount::text as amount, kind,
		        order_id, coalesce(provider, 'platega') as provider,
		        platega_id, rollypay_id, status, meta,
		        (extract(epoch from created_at) * 1000)::float8 as created_at_ms
		   from payments
		  where user_id = $1 and coalesce(provider, '') <> 'admin'
		  order by created_at desc limit $2`,
		[tgId, limit],
	);
}

/* ─────────────────────────── Кошелёк ─────────────────────────── */

export class InsufficientFundsError extends Error {
	constructor(
		readonly balance: number,
		readonly required: number,
	) {
		super('Недостаточно средств на балансе');
		this.name = 'InsufficientFundsError';
	}
}

export interface CreateTopupInput {
	tgId: string;
	amount: number;
	paymentMethod: string;
	provider?: string;
}

/** Создаёт платёж на пополнение кошелька. */
export async function createTopupPayment(
	input: CreateTopupInput,
): Promise<{ id: number; orderId: string }> {
	const orderId = crypto.randomUUID();
	const provider = input.provider || 'platega';
	const meta = JSON.stringify({
		source: 'miniapp',
		purpose: 'wallet',
		payment_method: input.paymentMethod,
		provider,
	});

	const rows = await query<{ id: number }>(
		`insert into payments (user_id, amount, kind, order_id, provider, status, meta)
		 values ($1, $2, 'topup', $3, $4::text, 'pending', $5::text)
		 returning id`,
		[input.tgId, input.amount, orderId, provider, meta],
	);

	return { id: Number(rows[0].id), orderId };
}

export interface WalletSubscriptionInput {
	tgId: string;
	/** Внешний orderId (чтобы заранее зарезервировать промокод). */
	orderId?: string;
	amount: number;
	planKey: string;
	planDays: number;
	devices: number;
	planId: string;
	months: number;
	trafficGb?: number | null;
	lteGb?: number | null;
	promoCode?: string;
	unlimited?: boolean;
}

export interface WalletSubscriptionResult {
	orderId: string;
	expiresAt: Date;
	balance: number;
}

/**
 * Списывает стоимость подписки с кошелька и сразу создаёт оплаченную
 * подписку. Баланс и подписка меняются в одной транзакции с блокировкой
 * строки пользователя, поэтому двойное списание невозможно.
 */
export async function createWalletSubscription(
	input: WalletSubscriptionInput,
): Promise<WalletSubscriptionResult> {
	await ensureWalletColumn();
	const orderId = input.orderId ?? crypto.randomUUID();
	const meta = JSON.stringify({
		plan_key: input.planKey,
		devices: input.devices,
		payment_method: 'wallet',
		plan_id: input.planId,
		months: input.months,
		...(input.trafficGb !== undefined ? { traffic_gb: input.trafficGb } : {}),
		...(input.lteGb !== undefined ? { lte_gb: input.lteGb } : {}),
		...(input.promoCode ? { promo_code: input.promoCode } : {}),
		...(input.unlimited ? { unlimited: true } : {}),
		source: 'miniapp',
	});

	const client = await pool().connect();
	try {
		await client.query('begin');

		const user = await client.query<{ wallet_balance: number }>(
			`select coalesce(wallet_balance, 0)::float8 as wallet_balance
			   from users where id = $1 for update`,
			[input.tgId],
		);
		if (!user.rowCount) {
			await client.query('rollback');
			throw new Error('Пользователь не найден');
		}

		const balance = Number(user.rows[0].wallet_balance) || 0;
		if (balance + 0.001 < input.amount) {
			await client.query('rollback');
			throw new InsufficientFundsError(balance, input.amount);
		}

		const updated = await client.query<{ wallet_balance: number }>(
			`update users set wallet_balance = coalesce(wallet_balance, 0) - $2
			  where id = $1
			  returning coalesce(wallet_balance, 0)::float8 as wallet_balance`,
			[input.tgId, input.amount],
		);

		const current = await client.query<{ expires_at_ms: number | null }>(
			`select (extract(epoch from max(expires_at)) * 1000)::float8 as expires_at_ms
			   from subscriptions
			  where user_id = $1 and status <> 'cancelled' and expires_at > now()`,
			[input.tgId],
		);
		const base = Math.max(
			Date.now(),
			Number(current.rows[0]?.expires_at_ms ?? 0) || 0,
		);
		const expiresAt = new Date(base + input.planDays * 86_400_000);
		// Колонка — timestamp without time zone: передаём наивный UTC,
		// иначе Postgres сдвинет время на таймзону сессии.
		const expiresAtSql = expiresAt.toISOString().replace('T', ' ').replace('Z', '');

		const subscription = await client.query<{ expires_at_ms: number }>(
			`insert into subscriptions (user_id, plan, status, devices, expires_at)
			 values ($1, $2, 'active', $3, $4)
			 returning (extract(epoch from expires_at) * 1000)::float8 as expires_at_ms`,
			[input.tgId, input.planKey, input.devices, expiresAtSql],
		);

		await client.query(
			`insert into payments (user_id, amount, kind, order_id, status, meta)
			 values ($1, $2, 'subscription', $3, 'paid', $4::text)`,
			[input.tgId, input.amount, orderId, meta],
		);

		await client.query('commit');

		return {
			orderId,
			expiresAt: new Date(Number(subscription.rows[0].expires_at_ms)),
			balance: Number(updated.rows[0].wallet_balance) || 0,
		};
	} catch (error) {
		await client.query('rollback').catch(() => undefined);
		throw error;
	} finally {
		client.release();
	}
}

/** Помечает резерв промокода оплаченным (для покупки с кошелька). */
export async function confirmPromo(orderId: string): Promise<void> {
	try {
		await query(
			`update promo_redemptions set status = 'paid'
			  where order_id = $1 and status = 'pending'`,
			[orderId],
		);
	} catch (error) {
		if (!isMissingTable(error)) {
			console.warn('[botdb] promo confirm skipped:', (error as Error).message);
		}
	}
}
