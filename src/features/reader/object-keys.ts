/** Where the content of a file is in the object store. */
export const filePrefix = (fileId: string): string => `book-files/${fileId}/`;

export const chunkKey = (fileId: string, index: number): string => `${filePrefix(fileId)}${index}`;
