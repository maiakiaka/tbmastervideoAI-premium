
export interface CharacterSlot {
  id: number;
  file: File | null;
  previewUrl: string | null;
  isSelected: boolean;
}

export interface ContextSlot {
  file: File | null;
  previewUrl: string | null;
  use: boolean;
}

export interface GeneratedImage {
  file: File;
  previewUrl: string;
}
