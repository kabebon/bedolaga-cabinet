import apiClient from './client';

export interface AutopayTemplate {
  /** Пустая строка — используется стандартный перевод из лока́лей бота. */
  template: string;
}

export const autopayNoticeApi = {
  get: async (): Promise<AutopayTemplate> => {
    const response = await apiClient.get<AutopayTemplate>(
      '/cabinet/admin/notifications/autopay-template',
    );
    return response.data;
  },
  save: async (template: string): Promise<AutopayTemplate> => {
    const response = await apiClient.put<AutopayTemplate>(
      '/cabinet/admin/notifications/autopay-template',
      { template },
    );
    return response.data;
  },
};
