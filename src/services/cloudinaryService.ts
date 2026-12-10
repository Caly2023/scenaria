export interface CloudinaryUploadResponse {
  asset_id: string;
  public_id: string;
  version: number;
  version_id: string;
  signature: string;
  width: number;
  height: number;
  format: string;
  resource_type: string;
  created_at: string;
  tags: string[];
  bytes: number;
  type: string;
  etag: string;
  placeholder: boolean;
  url: string;
  secure_url: string;
  folder: string;
  original_filename: string;
}

export const cloudinaryService = {
  /**
   * Upload an image to Cloudinary (Frontend unsigned upload).
   * @param file File, Blob, or Data URI (base64 string)
   * @param folder Folder to upload to
   * @returns CloudinaryUploadResponse
   */
  async uploadImage(file: File | Blob | string, folder: string = 'scenaria/characters'): Promise<CloudinaryUploadResponse> {
    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      throw new Error('Cloudinary configuration is missing');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);
    formData.append('folder', folder);

    let response: Response;
    try {
      response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: formData,
      });
    } catch (e) {
      throw new Error(`Cloudinary upload failed: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    }

    if (!response.ok) {
      const errorData = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(`Cloudinary upload failed: ${errorData.error?.message || response.statusText}`);
    }
    return (await response.json()) as CloudinaryUploadResponse;
  }
};
