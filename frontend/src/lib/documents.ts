import { apiJson } from "@/lib/api/config";

export interface ReadDocumentResult {
    success: boolean;
    document: {
        name: string;
        path: string;
        extension: string;
        content: string;
        characters: number;
    };
}

export type DocumentPreview = Omit<ReadDocumentResult["document"], "path"> & { path?: string };

export async function uploadDocument(file: File): Promise<{ success: boolean; document: DocumentPreview }> {
    const form = new FormData();
    form.append("file", file);
    return apiJson("/api/documents/upload", { method: "POST", body: form }, 120000);
}

export async function readLocalDocument(path: string): Promise<ReadDocumentResult> {
    return apiJson("/api/documents/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
    }, 120000);
}
