import type {
  AuthUser,
  DashboardStats,
  DeliverableFile,
  GiftDistribution,
  GiftItem,
  GiftKit,
  PaymentMethod,
  Prize,
  Recipient,
  RecipientScanResult,
} from '../types/fest';

const TOKEN_KEY = 'baust_fest_jwt';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data?.detail || `Request failed with status ${res.status}`,
      res.status,
    );
  }
  return data as T;
}

export const festApi = {
  async login(
    username: string,
    password: string,
  ): Promise<{ access: string; user: AuthUser }> {
    const data = await request<{ access: string; user: AuthUser }>(
      '/api/auth/token/',
      {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      },
    );
    localStorage.setItem(TOKEN_KEY, data.access);
    return data;
  },

  async me(): Promise<{ user: AuthUser }> {
    return request<{ user: AuthUser }>('/api/auth/me/');
  },

  async getDashboardStats(): Promise<DashboardStats> {
    return request<DashboardStats>('/api/dashboard/stats/');
  },

  async getItems(): Promise<GiftItem[]> {
    return request<GiftItem[]>('/api/items/');
  },

  async createItem(payload: {
    item_name: string;
    variant: string | null;
    total_quantity: number;
  }): Promise<GiftItem> {
    return request<GiftItem>('/api/items/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateItemStock(id: number, total_quantity: number): Promise<GiftItem> {
    return request<GiftItem>(`/api/items/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ total_quantity }),
    });
  },

  async deleteItem(id: number): Promise<void> {
    return request<void>(`/api/items/${id}/`, { method: 'DELETE' });
  },

  async getKits(): Promise<GiftKit[]> {
    return request<GiftKit[]>('/api/kits/');
  },

  async addKitItem(payload: {
    kit: number;
    gift_item: number;
    quantity_per_kit: number;
  }): Promise<void> {
    return request<void>('/api/kit-items/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async removeKitItem(kitItemId: number): Promise<void> {
    return request<void>(`/api/kit-items/${kitItemId}/`, { method: 'DELETE' });
  },

  async getRecipients(): Promise<Recipient[]> {
    return request<Recipient[]>('/api/recipients/');
  },

  async createRecipient(payload: {
    full_name: string;
    role: Recipient['role'];
    segment_name: string | null;
    team_name: string | null;
    tshirt_size: Recipient['tshirt_size'];
    phone: string;
  }): Promise<Recipient> {
    return request<Recipient>('/api/recipients/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async scanQr(qrHash: string): Promise<RecipientScanResult> {
    return request<RecipientScanResult>(
      `/api/recipients/scan/${encodeURIComponent(qrHash.trim())}/`,
    );
  },

  async submitHandover(payload: {
    recipient_id: number;
    delivered_item_ids: number[];
    pending_item_ids: number[];
  }): Promise<{ message: string; distributions: GiftDistribution[] }> {
    return request('/api/distributions/handover/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getDistributions(): Promise<GiftDistribution[]> {
    return request<GiftDistribution[]>('/api/distributions/');
  },

  async getPrizes(): Promise<Prize[]> {
    return request<Prize[]>('/api/prizes/');
  },

  async createPrize(payload: {
    segment_name: string;
    position: string;
    prize_money: number;
    crest_included: boolean;
    winner_team_or_name: string;
  }): Promise<Prize> {
    return request<Prize>('/api/prizes/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async handoverPrize(
    prizeId: number,
    payload: {
      received_by_recipient_id: number | null;
      payment_method: PaymentMethod;
      transaction_or_receipt_no: string | null;
    },
  ): Promise<Prize> {
    return request<Prize>(`/api/prizes/${prizeId}/handover/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getDeliverables(): Promise<{ files: DeliverableFile[] }> {
    return request<{ files: DeliverableFile[] }>('/api/deliverables/');
  },
};
