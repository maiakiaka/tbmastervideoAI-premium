import React from 'react';
import { DownloadIcon } from './icons/DownloadIcon';
import { ViewIcon } from './icons/ViewIcon';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { UploadIcon } from './icons/UploadIcon';
import type { GeneratedImage } from '../types';

const EditIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z" />
    </svg>
);

interface ResultsPanelProps {
    images: GeneratedImage[];
    isLoading: boolean;
    error: string | null;
    onPreview: (imageUrl: string) => void;
    onOpenEditModal: (file: File, index: number) => void;
    onUploadToResults: (file: File) => void;
}

interface ResultImageProps {
    image: GeneratedImage;
    index: number;
    onPreview: (url: string) => void;
    onOpenEditModal: (file: File, index: number) => void;
}


const ResultImage: React.FC<ResultImageProps> = ({ image, index, onPreview, onOpenEditModal }) => {
    return (
        <div className="group relative aspect-square bg-[var(--background-tertiary)] rounded-lg overflow-hidden">
            <img src={image.previewUrl} alt="Generated result" className="w-full h-full object-cover"/>
            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-300 flex items-center justify-center gap-2">
                <button
                    onClick={() => onPreview(image.previewUrl)}
                    className="relative group/btn p-3 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 hover:bg-black/60"
                    aria-label="Xem trước"
                >
                    <ViewIcon />
                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Xem trước</span>
                </button>
                <a
                    href={image.previewUrl}
                    download={`tb-master-animation-${Date.now()}.png`}
                    className="relative group/btn p-3 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-75 hover:bg-black/60"
                    aria-label="Tải xuống"
                >
                    <DownloadIcon />
                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Tải xuống</span>
                </a>
                 <button
                    onClick={() => onOpenEditModal(image.file, index)}
                    className="relative group/btn p-3 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-150 hover:bg-black/60"
                    aria-label="Chỉnh sửa"
                >
                    <EditIcon />
                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Chỉnh sửa</span>
                </button>
            </div>
        </div>
    );
};

export const ResultsPanel: React.FC<ResultsPanelProps> = ({ images, isLoading, error, onPreview, onOpenEditModal, onUploadToResults }) => {
    const hasResults = images.length > 0;
    const uploadInputRef = React.useRef<HTMLInputElement>(null);

    const handleUploadClick = () => {
        uploadInputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            onUploadToResults(e.target.files[0]);
        }
        e.target.value = ''; // Allow re-uploading the same file
    };

    return (
        <div className="bg-[var(--background-secondary)] rounded-lg p-6 flex flex-col shadow-lg border border-[var(--border-primary)]" style={{boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)`}}>
            <div className="flex justify-between items-center mb-4">
                 <h2 className="text-xl font-semibold text-[var(--text-accent)]">Kết quả</h2>
                 <input
                    type="file"
                    ref={uploadInputRef}
                    onChange={handleFileChange}
                    accept="image/png, image/jpeg, image/webp"
                    className="hidden"
                    id="results-upload"
                 />
                 <button
                    onClick={handleUploadClick}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-semibold bg-[var(--background-tertiary)] text-[var(--text-accent)] rounded-lg hover:bg-[var(--background-interactive)] transition-colors"
                >
                    <UploadIcon className="h-5 w-5" />
                    Tải ảnh lên để sửa
                </button>
            </div>
            <div className="flex-grow grid grid-cols-2 gap-4 content-start">
                {isLoading && (
                    <div className="col-span-2 flex flex-col items-center justify-center h-full min-h-[400px] text-[var(--text-secondary)]">
                        <SpinnerIcon />
                        <p className="mt-4 text-lg">AI đang sáng tạo, vui lòng chờ...</p>
                        <p className="text-sm">Quá trình này có thể mất một chút thời gian.</p>
                    </div>
                )}
                {error && !isLoading && (
                    <div className="col-span-2 flex items-center justify-center h-full min-h-[400px] bg-[var(--danger-background)] rounded-lg p-4 text-[var(--danger-text)] text-center">
                        <p>{error}</p>
                    </div>
                )}
                {!isLoading && !error && !hasResults && (
                     <div className="col-span-2 flex flex-col items-center justify-center h-full min-h-[400px] text-[var(--text-secondary)]">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <p className="mt-4 text-lg">Kết quả sẽ được hiển thị ở đây</p>
                    </div>
                )}
                {hasResults && images.map((img, index) => (
                    <ResultImage key={index} image={img} index={index} onPreview={onPreview} onOpenEditModal={onOpenEditModal} />
                ))}
            </div>
        </div>
    );
};