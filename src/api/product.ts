import type { ApiUtils } from './types';

export default (utils: ApiUtils) => {
    return {
        ...utils.makeCruds('products', 'product'),

        // Product pictures (selloutPizza/specs/006-product-images). The server checks, resizes and
        // stores the file. The multipart header overrides the instance's JSON default, which would
        // otherwise make axios serialize the FormData as JSON. The browser adds the boundary.
        uploadImage: (id: string, file: File) => {
            const body = new FormData();
            body.append('file', file);

            return utils.$put(`product/image?id=${encodeURIComponent(id)}`, body as unknown as Record<string, unknown>, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
        },

        removeImage: (id: string) => utils.$delete('product/image', { id })
    }
}
