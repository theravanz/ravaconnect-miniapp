/** Общие типы платёжных провайдеров мини-приложения. */

export type PaymentProviderId = 'platega' | 'rollypay';

export type PaymentMethod = string;

export interface CreatePaymentInput {
	orderId: string;
	/** Сумма в рублях. */
	amount: number;
	planKey: string;
	paymentMethod: string;
	/** Описание платежа; по умолчанию — подписка. */
	description?: string;
	returnUrl: string;
	failedUrl: string;
	userId: string;
	userEmail: string;
	userName?: string;
}

export interface CreatePaymentResult {
	paymentUrl: string;
	paymentId: string;
	provider: PaymentProviderId;
}

export class PaymentProviderError extends Error {
	constructor(
		message: string,
		readonly status?: number,
		readonly details?: unknown,
	) {
		super(message);
		this.name = 'PaymentProviderError';
	}
}

export interface PaymentProvider {
	id: PaymentProviderId;
	title: string;
	methods: string[];
	requiresEmail: boolean;
	isConfigured(): boolean;
	createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
}
