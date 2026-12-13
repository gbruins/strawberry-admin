import type { AxiosRequestConfig } from 'axios';
import type { ApiUtils } from './types';
import type { DashboardRangeKey } from '@/types/report';

export default (utils: ApiUtils) => {
    return {
        // The admin dashboard's figures, all computed by the server (specs/007-admin-dashboard)
        dashboard: (range: DashboardRangeKey, config?: AxiosRequestConfig) => {
            return utils.$get('reports/dashboard', { range }, config);
        }
    }
}
