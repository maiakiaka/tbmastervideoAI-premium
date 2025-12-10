import React, { useState, useCallback } from 'react';
import { generateScript, generateImagePrompts } from '../services/geminiService';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { ClipboardIcon } from './icons/ClipboardIcon';

const ResultPanel: React.FC<{
    title: string;
    content: string;
    isLoading: boolean;
    error: string | null;
    placeholderIcon: React.ReactNode;
    placeholderText: string;
}> = ({ title, content, isLoading, error, placeholderIcon, placeholderText }) => {
    
    const handleCopyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
    };

    return (
        <div className="bg-[var(--background-secondary)] rounded-lg p-6 flex flex-col shadow-lg h-full" style={{ boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)` }}>
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-[var(--text-accent)]">{title}</h2>
                {content && !isLoading && (
                    <button
                        onClick={() => handleCopyToClipboard(content)}
                        className="flex items-center gap-2 px-3 py-2 text-sm font-semibold bg-[var(--background-tertiary)] text-[var(--text-accent)] rounded-lg hover:bg-[var(--background-interactive)] transition-colors"
                    >
                        <ClipboardIcon />
                        Sao chép
                    </button>
                )}
            </div>
            <div className="flex-grow bg-[var(--background-primary)] rounded-lg p-4 overflow-y-auto">
                {isLoading && (
                    <div className="flex flex-col items-center justify-center h-full text-[var(--text-secondary)]">
                        <SpinnerIcon />
                        <p className="mt-4 text-lg">AI đang xử lý, vui lòng chờ...</p>
                    </div>
                )}
                {error && !isLoading && (
                    <div className="flex items-center justify-center h-full bg-[var(--danger-background)] rounded-lg p-4 text-[var(--danger-text)] text-center">
                        <p>{error}</p>
                    </div>
                )}
                {!isLoading && !error && !content && (
                    <div className="flex flex-col items-center justify-center h-full text-[var(--text-secondary)] text-center">
                        {placeholderIcon}
                        <p className="mt-4 text-lg">{placeholderText}</p>
                    </div>
                )}
                {content && (
                    <pre className="whitespace-pre-wrap text-[var(--text-primary)] font-sans text-sm">{content}</pre>
                )}
            </div>
        </div>
    );
};


export const ScenarioBuilderPanel: React.FC = () => {
    const [scenarioIdea, setScenarioIdea] = useState('');
    const [generatedScript, setGeneratedScript] = useState('');
    const [generatedPrompts, setGeneratedPrompts] = useState('');
    const [isLoadingScript, setIsLoadingScript] = useState(false);
    const [isLoadingPrompts, setIsLoadingPrompts] = useState(false);
    const [error, setError] = useState<{ source: 'script' | 'prompts'; message: string } | null>(null);

    const handleGenerateScript = useCallback(async () => {
        if (!scenarioIdea.trim()) {
            setError({ source: 'script', message: 'Vui lòng nhập ý tưởng kịch bản.'});
            return;
        }
        setIsLoadingScript(true);
        setError(null);
        setGeneratedScript('');
        setGeneratedPrompts(''); // Clear prompts when a new script is made
        try {
            const script = await generateScript(scenarioIdea);
            setGeneratedScript(script);
        } catch (e) {
            const message = e instanceof Error ? e.message : 'Đã xảy ra lỗi không xác định khi tạo kịch bản.';
            setError({ source: 'script', message });
        } finally {
            setIsLoadingScript(false);
        }
    }, [scenarioIdea]);

    const handleGeneratePrompts = useCallback(async () => {
        if (!generatedScript.trim()) {
            setError({ source: 'prompts', message: 'Vui lòng tạo kịch bản trước khi tạo prompt hình ảnh.'});
            return;
        }
        setIsLoadingPrompts(true);
        setError(null);
        setGeneratedPrompts('');
        try {
            const prompts = await generateImagePrompts(generatedScript);
            setGeneratedPrompts(prompts);
        } catch (e) {
            const message = e instanceof Error ? e.message : 'Đã xảy ra lỗi không xác định khi tạo prompt.';
            setError({ source: 'prompts', message });
        } finally {
            setIsLoadingPrompts(false);
        }
    }, [generatedScript]);
    
    const ScriptPlaceholderIcon = () => (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
    );

    const PromptPlaceholderIcon = () => (
         <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
    );

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 h-full">
            {/* Column 1: Controls */}
            <div className="bg-[var(--background-secondary)] rounded-lg p-6 flex flex-col gap-6 shadow-lg lg:col-span-1" style={{ boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)` }}>
                <div className="flex flex-col gap-4">
                    <div>
                        <h2 className="text-xl font-semibold mb-3 text-[var(--text-accent)]">1. Gợi ý kịch bản</h2>
                        <textarea
                            value={scenarioIdea}
                            onChange={(e) => setScenarioIdea(e.target.value)}
                            placeholder="Tạo cho tôi một kịch bản video về nội dung gia đình Crood lạc về thời hiện đại, mood vui vẻ, phong cách hoạt hình 3D Pixar, tỷ lệ 16:9, gồm 4 nhân vật chính (trừ người bà ra), độ dài là 3 phút, lời thoại nhân vật bằng Tiếng Anh."
                            className="w-full h-40 p-3 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]"
                            rows={8}
                        />
                    </div>
                    <button
                        onClick={handleGenerateScript}
                        disabled={isLoadingScript}
                        className="w-full bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] text-white font-bold py-3 px-4 rounded-lg hover:from-[var(--cta-gradient-from-hover)] hover:to-[var(--cta-gradient-to-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2"
                    >
                        {isLoadingScript && <SpinnerIcon />}
                        {isLoadingScript ? 'Đang tư duy...' : 'Gợi ý kịch bản'}
                    </button>
                </div>

                <div className="flex-grow border-t border-[var(--border-primary)] my-4"></div>

                <div className="flex flex-col gap-4">
                    <div>
                        <h2 className="text-xl font-semibold mb-3 text-[var(--text-accent)]">2. Prompt hình ảnh</h2>
                        <p className="text-sm text-[var(--text-secondary)] mb-3">
                            Sau khi có kịch bản, nhấn nút này để AI tự động tạo prompt hình ảnh cho từng cảnh.
                        </p>
                    </div>
                    <button
                        onClick={handleGeneratePrompts}
                        disabled={isLoadingPrompts || !generatedScript}
                        className="w-full bg-[var(--background-tertiary)] text-[var(--text-accent)] font-semibold border border-[var(--border-primary)] py-3 px-4 rounded-lg hover:bg-[var(--background-interactive)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                    >
                        {isLoadingPrompts && <SpinnerIcon />}
                        {isLoadingPrompts ? 'Đang tạo...' : 'Tạo Prompt hình ảnh'}
                    </button>
                </div>
            </div>

            {/* Vertically Stacked Results Column */}
            <div className="lg:col-span-2 grid grid-rows-2 gap-8">
                 {/* Top Panel: Script Results */}
                 <ResultPanel
                    title="Kịch bản chi tiết"
                    content={generatedScript}
                    isLoading={isLoadingScript}
                    error={error?.source === 'script' ? error.message : null}
                    placeholderIcon={<ScriptPlaceholderIcon />}
                    placeholderText="Kết quả kịch bản sẽ hiển thị ở đây."
                 />

                {/* Bottom Panel: Prompt Results */}
                 <ResultPanel
                    title="Prompts hình ảnh"
                    content={generatedPrompts}
                    isLoading={isLoadingPrompts}
                    error={error?.source === 'prompts' ? error.message : null}
                    placeholderIcon={<PromptPlaceholderIcon />}
                    placeholderText="Kết quả prompt sẽ hiển thị ở đây."
                />
            </div>
        </div>
    );
};