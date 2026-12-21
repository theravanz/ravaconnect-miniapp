/**
 * Общий сервис оплаты мини-приложения: выбор активного провайдера
 * и создание платежа. Активен шлюз, только если флаг в settings включён
 * и ключи заданы в env.
 */

import { getPaymentProviderFlags } from '../botdb';
import { plategaProvider } from './providers/platega';
import { rollypayProvider } from './providers/rollypay';
import {
	PaymentProviderError,
	type CreatePaymentInput,
	type CreatePaymentResult,
	type PaymentProvider,
	type PaymentProviderId,
} from './types';

export const PAYMENT_PROVIDERS: Record<PaymentProviderId, PaymentProvider> = {
	platega: plategaProvider,
	rollypay: rollypayProvider,
};

export const PROVIDER_IDS: PaymentProviderId[] = ['platega', 'rollypay'];

export function isPaymentProviderId(value: unknown): value is PaymentProviderId {
	return value === 'platega' || value === 'rollypay';
}

export function getProvider(id: PaymentProviderId): PaymentProvider {
	return PAYMENT_PROVIDERS[id];
}

/** Максимальная сумма одной транзакции, ₽ (PAYMENT_MAX_TRANSACTION_RUB). */
export function getMaxTransactionRub(): number {
	const raw = Number((process.env.PAYMENT_MAX_TRANSACTION_RUB ?? '').trim());
	return Number.isFinite(raw) && raw > 0 ? raw : 10_000;
}

/** Активные шлюзы: флаг включён И ключи есть в env. */
export async function getActiveProviders(): Promise<PaymentProviderId[]> {
	const flags = await getPaymentProviderFlags();
	return PROVIDER_IDS.filter((id) => {
		const enabled = id === 'rollypay' ? flags.rollypayEnabled : flags.plategaEnabled;
		return enabled && getProvider(id).isConfigured();
	});
}

export async function isProviderActive(id: PaymentProviderId): Promise<boolean> {
	return (await getActiveProviders()).includes(id);
}

export interface PaymentProviderInfo {
	id: PaymentProviderId;
	title: string;
	enabled: boolean;
	methods: string[];
	requiresEmail: boolean;
}

/** Список провайдеров для GET /api/payments/methods. */
export async function listPaymentProviders(): Promise<PaymentProviderInfo[]> {
	const active = new Set(await getActiveProviders());
	return PROVIDER_IDS.map((id) => {
		const provider = getProvider(id);
		return {
			id,
			title: provider.title,
			enabled: active.has(id),
			methods: provider.methods,
			requiresEmail: provider.requiresEmail,
		};
	});
}

/**
 * Проверяет шлюз из запроса и возвращает его адаптер.
 * Без provider берёт первый активный.
 */
export async function resolveProvider(raw?: string): Promise<PaymentProvider> {
	const requested = (raw ?? '').trim().toLowerCase();
	if (!requested) {
		const active = await getActiveProviders();
		if (!active.length) {
			throw new PaymentProviderError('Оплата временно недоступна', 503);
		}
		return getProvider(active[0]);
	}
	if (!isPaymentProviderId(requested)) {
		throw new PaymentProviderError('Неизвестный платёжный провайдер', 400);
	}
	const provider = getProvider(requested);
	if (!provider.isConfigured()) {
		throw new PaymentProviderError(`Провайдер ${provider.title} не настроен`, 503);
	}
	if (!(await isProviderActive(requested))) {
		throw new PaymentProviderError(`Провайдер ${provider.title} отключён`, 400);
	}
	return provider;
}

export async function createPayment(
	providerId: PaymentProviderId,
	input: CreatePaymentInput,
): Promise<CreatePaymentResult> {
	const provider = getProvider(providerId);
	if (!provider.isConfigured()) {
		throw new PaymentProviderError(`Провайдер ${provider.title} не настроен`, 503);
	}
	if (!(await isProviderActive(providerId))) {
		throw new PaymentProviderError(`Провайдер ${provider.title} отключён`, 400);
	}
	const limit = getMaxTransactionRub();
	if (input.amount > limit) {
		throw new PaymentProviderError(
			`Сумма одной транзакции не может превышать ${limit.toLocaleString('ru-RU')} ₽`,
			400,
		);
	}
	return provider.createPayment(input);
}
