import React from 'react';
import { ViewIcon } from './icons/ViewIcon';
import { DownloadIcon } from './icons/DownloadIcon';

interface ImageLibraryPanelProps {
    images: string[];
    onPreview: (imageUrl: string) => void;
}

export const ImageLibraryPanel: React.FC<ImageLibraryPanelProps> = ({ images, onPreview }) => {
    return (
        <section className="bg-[var(--background-secondary)] rounded-lg p-6 shadow-lg border border-[var(--border-primary)]" style={{boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)`}}>
            <h2 className="text-xl font-semibold mb-4 text-[var(--text-accent)]">Thư viện ảnh</h2>
            {images.length === 0 ? (
                <div className="text-center text-[var(--text-secondary)] py-8">
                    <p>Hình ảnh bạn tải lên và tạo ra sẽ được lưu tại đây.</p>
                </div>
            ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3">
                    {images.map((img, index) => (
                        <div 
                            key={index} 
                            className="group relative aspect-square bg-[var(--background-tertiary)] rounded-lg overflow-hidden"
                        >
                            <img src={img} alt={`Library image ${index + 1}`} className="w-full h-full object-cover" loading="lazy" />
                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-60 transition-all duration-300 flex items-center justify-center gap-2">
                                <button
                                    onClick={() => onPreview(img)}
                                    className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 hover:bg-black/60"
                                    aria-label="Phóng lớn"
                                >
                                     <ViewIcon />
                                     <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Phóng lớn</span>
                                </button>
                                <a
                                    href={img}
                                    download={`library-image-${Date.now()}-${index}.png`}
                                    className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-75 hover:bg-black/60"
                                    aria-label="Tải xuống"
                                >
                                    <DownloadIcon />
                                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Tải xuống</span>
                                </a>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
};