export interface TextItem {
    id: string;
    content: string;
    charCount: number;
    timestamp: string;
    pinned?: boolean;
    pinnedAt?: string;
}
export interface ImageItem {
    id: string;
    dataUrl: string;
    width: number;
    height: number;
    timestamp: string;
    pinned?: boolean;
    pinnedAt?: string;
}
export interface ClipboardData {
    textItems: TextItem[];
    imageItems: ImageItem[];
}
declare const electronAPI: {
    getClipboardData: () => Promise<ClipboardData>;
    addTextItem: (content: string) => Promise<TextItem>;
    addImageItem: (dataUrl: string, width: number, height: number) => Promise<ImageItem>;
    deleteTextItem: (id: string) => Promise<boolean>;
    deleteImageItem: (id: string) => Promise<boolean>;
    togglePinItem: (type: "text" | "image", id: string) => Promise<{
        success: boolean;
        error?: string;
        item?: any;
    }>;
    clearAll: () => Promise<boolean>;
    copyToClipboard: (type: "text" | "image", content: string) => Promise<boolean>;
    onClipboardText: (callback: (text: string) => void) => () => Electron.IpcRenderer;
    onClipboardImage: (callback: (dataUrl: string) => void) => () => Electron.IpcRenderer;
    windowMinimize: () => Promise<any>;
    windowClose: () => Promise<any>;
    getSettings: () => Promise<{
        shortcut: string;
        closeBehavior: string;
        alwaysOnTop: boolean;
        theme: string;
    }>;
    setShortcut: (shortcut: string) => Promise<boolean>;
    setCloseBehavior: (behavior: string) => Promise<boolean>;
    setAlwaysOnTop: (alwaysOnTop: boolean) => Promise<boolean>;
    setTheme: (theme: string) => Promise<boolean>;
    getPlatform: () => Promise<string>;
};
declare global {
    interface Window {
        electronAPI: typeof electronAPI;
    }
}
export {};
