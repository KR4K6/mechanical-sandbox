// Provided only by the local macOS host. Browser builds keep their original IO.
declare global {
  interface Window {
    sandboxMac?: {
      library: string | null;
      send: (action: string, value?: string, name?: string) => void;
      command?: (action: string, value: string) => void;
    };
  }
}
export const mac = typeof window === "undefined" ? undefined : window.sandboxMac;
