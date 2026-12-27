const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '');

export async function fetchRemote<T>(path: string): Promise<T | null> {
  if (!API_BASE) return null;
  try {
    const response = await fetch(`${API_BASE}${path}`, { next: { revalidate: 300 } });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
