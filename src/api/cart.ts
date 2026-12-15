import type { AxiosRequestConfig } from 'axios';
import type { ApiUtils } from './types';
import type { CreateRefund, RefundRequest } from '@/types/refund';

export default (utils: ApiUtils) => {
    return {
        ...utils.makeCruds('carts', 'cart'),

        // Refunds of paid orders (specs/008-admin-refunds); every amount comes from the server
        refunds: {
            read: (id: string, config?: AxiosRequestConfig) => utils.$get('cart/refunds', { id }, config),
            preview: (body: RefundRequest, config?: AxiosRequestConfig) => utils.$post('cart/refund/preview', body, config),
            create: (body: CreateRefund, config?: AxiosRequestConfig) => utils.$post('cart/refund', body, config)
        },

        notes: {
            update: (id: string, notes: unknown[], config?: AxiosRequestConfig) => {
                return utils.$put(
                    'cart/notes',
                    {
                        id,
                        admin_order_notes: notes
                    },
                    config
                );
            }
        }
    }
}
