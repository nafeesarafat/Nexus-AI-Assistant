
export { };

declare global {
    interface Window {
        nexusDesktop?: {
            isDesktop: boolean;
            platform: string;
            version: string;
        };
    }
}
