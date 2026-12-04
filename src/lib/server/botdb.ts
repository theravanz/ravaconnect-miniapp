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
	platega_id: string | null;
	status: string;
	meta: string | null;
	created_at_ms: number;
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

export async function getBotUser(tgId: string): Promise<BotUserRow | null> {
	try {
		const rows = await query<BotUserRow>(
			`select id::text as id, username, coalesce(is_banned, false) as is_banned,
			        coalesce(referral_balance, 0)::float8 as referral_balance,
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
		const rows = await query<Omit<BotUserRow, 'referral_code' | 'invited_count'>>(
			`select id::text as id, username, coalesce(is_banned, false) as is_banned,
			        coalesce(referral_balance, 0)::float8 as referral_balance
			   from users where id = $1 limit 1`,
			[tgId],
		);
		return rows[0] ? { ...rows[0], referral_code: null, invited_count: 0 } : null;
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
}

export async function createPayment(
	input: CreatePaymentInput,
): Promise<{ id: number; orderId: string }> {
	const orderId = crypto.randomUUID();
	const meta = JSON.stringify({
		plan_key: input.planKey,
		devices: input.devices,
		payment_method: input.paymentMethod,
		plan_id: input.planId,
		months: input.months,
		...(input.trafficGb !== undefined ? { traffic_gb: input.trafficGb } : {}),
		...(input.lteGb !== undefined ? { lte_gb: input.lteGb } : {}),
		...(input.promoCode ? { promo_code: input.promoCode } : {}),
		...(input.unlimited ? { unlimited: true } : {}),
		source: 'miniapp',
	});

	const rows = await query<{ id: number }>(
		`insert into payments (user_id, amount, kind, order_id, status, meta)
		 values ($1, $2, 'subscription', $3, 'pending', $4)
		 returning id`,
		[input.tgId, input.amount, orderId, meta],
	);

	return { id: Number(rows[0].id), orderId };
}

export async function markPaymentCreated(id: number, plategaId: string | null): Promise<void> {
	await query(
		`update payments set status = 'created', platega_id = coalesce($2, platega_id)
		  where id = $1`,
		[id, plategaId],
	);
}

export async function markPaymentFailed(id: number): Promise<void> {
	await query(`update payments set status = 'failed' where id = $1 and status <> 'paid'`, [id]);
}

export async function getPaymentByOrderId(orderId: string): Promise<BotPaymentRow | null> {
	const rows = await query<BotPaymentRow>(
		`select id, user_id::text as user_id, amount::text as amount, kind,
		        order_id, platega_id, status, meta,
		        (extract(epoch from created_at) * 1000)::float8 as created_at_ms
		   from payments where order_id = $1 limit 1`,
		[orderId],
	);
	return rows[0] ?? null;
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

/** Последние платежи пользователя — для экрана истории. */
export async function getPayments(tgId: string, limit = 30): Promise<BotPaymentRow[]> {
	return query<BotPaymentRow>(
		`select id, user_id::text as user_id, amount::text as amount, kind,
		        order_id, platega_id, status, meta,
		        (extract(epoch from created_at) * 1000)::float8 as created_at_ms
		   from payments where user_id = $1 order by created_at desc limit $2`,
		[tgId, limit],
	);
}
