/** Адаптер Platega для общего сервиса оплаты мини-приложения. */

import {
	createPlategaPayment,
	getPlategaConfig,
	PlategaError,
	type PaymentMethod as PlategaMethod,
} from '../../platega';
import {
	PaymentProviderError,
	type CreatePaymentInput,
	type CreatePaymentResult,
	type PaymentProvider,
} from '../types';

const METHODS: PlategaMethod[] = ['sbp', 'card', 'crypto'];

export const plategaProvider: PaymentProvider = {
	id: 'platega',
	title: 'Platega',
	methods: METHODS,
	requiresEmail: true,

	isConfigured() {
		return getPlategaConfig().configured;
	},

	async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
		const method = METHODS.includes(input.paymentMethod as PlategaMethod)
			? (input.paymentMethod as PlategaMethod)
			: 'sbp';
		try {
			const result = await createPlategaPayment({
				orderId: input.orderId,
				amount: input.amount,
				planKey: input.planKey,
				description: input.description,
				paymentMethod: method,
				returnUrl: input.returnUrl,
				failedUrl: input.failedUrl,
				userId: input.userId,
				userEmail: input.userEmail,
				userName: input.userName,
			});
			return { ...result, provider: 'platega' };
		} catch (error) {
			if (error instanceof PlategaError) {
				throw new PaymentProviderError(error.message, error.status, error.details);
			}
			throw new PaymentProviderError(
				error instanceof Error ? error.message : 'Не удалось создать платёж в Platega',
			);
		}
	},
};
