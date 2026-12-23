import { apiJson } from "@/lib/api/config";

function apiRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return apiJson<T>(endpoint, {
        ...options,
        headers: { "Content-Type": "application/json", ...options?.headers },
    });
}

export interface SystemInformation {
    os_release: string;
    os_version: string;
    processor: string;
    operating_system: string;
    computer_name: string;
    architecture: string;
    cpu_cores: number | null;
    python_version: string;
    disks: { drive: string; total_gb: number; used_gb: number; free_gb: number }[];
}

export interface LocalFile {
    name: string;
    path: string;
    extension: string;
}

export async function getSystemInformation() {
    return apiRequest<{
        success: boolean;
        data: SystemInformation;
    }>("/api/automation/system");
}

export async function launchApplication(appName: string) {
    return apiRequest<{
        success: boolean;
        message: string;
    }>("/api/automation/launch-app", {
        method: "POST",
        body: JSON.stringify({ app_name: appName }),
    });
}

export async function searchLocalFiles(query: string) {
    return apiRequest<{
        success: boolean;
        count: number;
        results: LocalFile[];
    }>("/api/automation/search-files", {
        method: "POST",
        body: JSON.stringify({ query }),
    });
}
