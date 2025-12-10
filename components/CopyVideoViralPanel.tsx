import React, { useRef } from 'react';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { UploadIcon } from './icons/UploadIcon';
import { TrashIcon } from './icons/TrashIcon';

interface CopyVideoViralPanelProps {
    viralVideo: { file: File, previewUrl: string } | null;
    isAnalyzing: boolean;
    error: string | null;
    analysis: string;
    onUpload: (file: File) => void;
    onAnalyze: () => void;
    onDelete: () => void;
}

export const CopyVideoViralPanel: React.FC<CopyVideoViralPanelProps> = ({
    viralVideo,
    isAnalyzing,
    error,
    analysis,
    onUpload,
    onAnalyze,
    onDelete
}) => {
    const videoInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            onUpload(e.target.files[0]);
        }
        e.target.value = ''; // Allow re-uploading the same file
    };

    const triggerUpload = () => {
        videoInputRef.current?.click();
    };

    return (
        <div className="bg-[var(--background-secondary)] rounded-lg p-6 w-full max-w-4xl mx-auto flex flex-col gap-6 shadow-lg border border-[var(--border-primary)]" style={{ boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)` }}>
            <h2 className="text-2xl font-semibold text-[var(--text-accent)]">Sao chép Video Viral</h2>
            <p className="text-[var(--text-secondary)] -mt-4">
                Tải lên một video viral để AI tự động phân tích và thiết lập các thông số cho kịch bản của bạn.
            </p>

            <div className="flex-grow flex flex-col items-center justify-center bg-[var(--background-primary)] p-4 rounded-lg min-h-[400px]">
                {viralVideo ? (
                    <div className="w-full h-full flex flex-col items-center">
                        <video 
                            src={viralVideo.previewUrl} 
                            controls 
                            className="max-w-full max-h-[500px] rounded-lg"
                        >
                            Trình duyệt của bạn không hỗ trợ thẻ video.
                        </video>
                    </div>
                ) : (
                    <div
                        onClick={triggerUpload}
                        className="cursor-pointer w-full h-full flex flex-col items-center justify-center border-2 border-dashed border-[var(--border-primary)] rounded-lg hover:border-[var(--border-accent)] hover:bg-[var(--background-tertiary)] transition-all duration-300"
                    >
                         <div className="text-center text-[var(--text-secondary)] p-4">
                            <UploadIcon />
                            <p className="mt-2 text-lg font-semibold">Nhấn để tải video lên</p>
                            <p className="text-sm">Hỗ trợ các định dạng MP4, MOV, WEBM...</p>
                        </div>
                    </div>
                )}
                 <input
                    type="file"
                    ref={videoInputRef}
                    onChange={handleFileChange}
                    accept="video/*"
                    className="hidden"
                />
            </div>
            
            {analysis && (
                <div className="w-full">
                    <h3 className="text-xl font-semibold text-[var(--text-accent)] mb-3">Phân tích chi tiết</h3>
                    <div className="bg-[var(--background-primary)] p-4 rounded-lg max-h-80 overflow-y-auto border border-[var(--border-primary)]">
                        <pre className="whitespace-pre-wrap text-sm text-[var(--text-primary)] font-sans">
                            {analysis}
                        </pre>
                    </div>
                </div>
            )}
            
            {error && !isAnalyzing && (
                <div className="bg-[var(--danger-background)] rounded-lg p-4 text-[var(--danger-text)] text-center">
                    <p>{error}</p>
                </div>
            )}

            <div className="flex justify-center items-center gap-4">
                 {viralVideo && (
                     <button
                        onClick={onDelete}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[var(--background-interactive)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--background-interactive-hover)] transition-colors"
                    >
                        <TrashIcon className="h-5 w-5" />
                        Xóa video
                    </button>
                 )}
                 <button
                    onClick={onAnalyze}
                    disabled={!viralVideo || isAnalyzing}
                    className="w-64 bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] text-white font-bold py-3 px-4 rounded-lg hover:from-[var(--cta-gradient-from-hover)] hover:to-[var(--cta-gradient-to-hover)] disabled:from-gray-500 disabled:to-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 text-lg"
                >
                    {isAnalyzing ? <SpinnerIcon /> : null}
                    {isAnalyzing ? 'Đang phân tích...' : 'Phân tích Video'}
                </button>
            </div>
        </div>
    );
};