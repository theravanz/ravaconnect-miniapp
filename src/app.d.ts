import type { SubscriptionBundle, DocMeta } from '$lib/types';

declare global {
        namespace App {
                interface PageData {
                        bundle?: SubscriptionBundle;
                        doc?: DocMeta;
                        currentPlan?: string;
                        expiresAt?: string;
                }
        }

        interface TelegramUser {
                id: number;
                first_name: string;
                last_name?: string;
                username?: string;
                photo_url?: string;
                language_code?: string;
        }

        interface TelegramWebApp {
                initData: string;
                initDataUnsafe: { user?: TelegramUser };
                version: string;
                colorScheme: 'light' | 'dark';
                ready(): void;
                expand(): void;
                close(): void;
                setHeaderColor(color: string): void;
                setBackgroundColor(color: string): void;
                isVersionAtLeast?(version: string): boolean;
                disableVerticalSwipes?(): void;
                openLink(url: string, options?: { try_instant_view?: boolean }): void;
                HapticFeedback: {
                        impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
                        notificationOccurred(type: 'error' | 'success' | 'warning'): void;
                };
        }

        interface Window {
                Telegram?: { WebApp?: TelegramWebApp };
        }
}

declare module '*.md?raw' {
	const content: string;
	export default content;
}
