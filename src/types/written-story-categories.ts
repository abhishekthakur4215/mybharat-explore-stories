/** CDN payload for Create Written Story category → tags master. */
export type WrittenStoryCategoryItem = {
  name: string;
  tags: string[];
};

export type WrittenStoryCategoriesResponse = {
  version?: number;
  updatedAt?: string;
  description?: string;
  categories: WrittenStoryCategoryItem[];
};
