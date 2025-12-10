import React, { useRef } from 'react';
import type { CharacterSlot, ContextSlot } from '../types';
import { ImageUploader } from './ImageUploader';
import { CheckIcon } from './icons/CheckIcon';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { ViewIcon } from './icons/ViewIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { TrashIcon } from './icons/TrashIcon';

const EditIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z" />
    </svg>
);

const ReplaceIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M4 20h5v-5M20 4h-5v5" />
    </svg>
);

interface ControlPanelProps {
    characters: CharacterSlot[];
    context: ContextSlot;
    prompt: string;
    negativePrompt: string;
    contextPrompt: string;
    aspectRatio: string;
    isLoading: boolean;
    isGeneratingContext: boolean;
    onCharacterImageUpload: (id: number, file: File) => void;
    onCharacterImageRemove: (id: number) => void;
    onCharacterSelect: (id: number) => void;
    onContextImageUpload: (file: File) => string;
    onContextUseToggle: () => void;
    onPromptChange: (value: string) => void;
    onNegativePromptChange: (value: string) => void;
    onContextPromptChange: (value: string) => void;
    onAspectRatioChange: (ratio: string) => void;
    onGenerate: () => void;
    onGenerateContext: () => void;
    onCharacterOrderChange: (dragIndex: number, dropIndex: number) => void;
    // Character generation
    characterGenPrompt: string;
    characterGenAspectRatio: string;
    generatedCharacter: { file: File | null; previewUrl: string | null };
    isGeneratingCharacter: boolean;
    onCharacterGenPromptChange: (value: string) => void;
    onCharacterGenAspectRatioChange: (ratio: string) => void;
    onGenerateCharacter: () => void;
    onAssignCharacter: (id: number) => void;
    onOpenEditModal: (file: File, type: 'generatedCharacter' | 'context' | 'characterSlot', id?: number) => void;
    onPreview: (imageUrl: string) => void;
    // Context generation
    contextGenAspectRatio: string;
    onContextGenAspectRatioChange: (ratio: string) => void;
    lastGeneratedContextUrl: string | null;
}

const ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'];
const CHARACTER_CONTEXT_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'];


export const ControlPanel: React.FC<ControlPanelProps> = ({
    characters,
    context,
    prompt,
    negativePrompt,
    contextPrompt,
    aspectRatio,
    isLoading,
    isGeneratingContext,
    onCharacterImageUpload,
    onCharacterImageRemove,
    onCharacterSelect,
    onContextImageUpload,
    onContextUseToggle,
    onPromptChange,
    onNegativePromptChange,
    onContextPromptChange,
    onAspectRatioChange,
    onGenerate,
    onGenerateContext,
    onCharacterOrderChange,
    characterGenPrompt,
    characterGenAspectRatio,
    generatedCharacter,
    isGeneratingCharacter,
    onCharacterGenPromptChange,
    onCharacterGenAspectRatioChange,
    onGenerateCharacter,
    onAssignCharacter,
    onOpenEditModal,
    onPreview,
    contextGenAspectRatio,
    onContextGenAspectRatioChange,
    lastGeneratedContextUrl
}) => {
    const [isAssignmentMenuOpen, setIsAssignmentMenuOpen] = React.useState(false);
    const uploaderRefs = React.useMemo(() => Array(6).fill(0).map(() => React.createRef<HTMLInputElement>()), []);
    const contextUploaderRef = useRef<HTMLInputElement>(null);

    // Drag and Drop state
    const dragItem = React.useRef<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null);

    const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
        dragItem.current = index;
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
        e.preventDefault();
        setDragOverIndex(index);
    };
    
    const handleDragLeave = () => {
        setDragOverIndex(null);
    };

    const handleDrop = (index: number) => {
        if (dragItem.current !== null && dragItem.current !== index) {
            onCharacterOrderChange(dragItem.current, index);
        }
        dragItem.current = null;
        setDragOverIndex(null);
    };

    return (
        <div className="bg-[var(--background-secondary)] rounded-lg p-6 flex flex-col gap-6 h-full shadow-lg border border-[var(--border-primary)]" style={{boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)`}}>
            <div>
                <h2 className="text-xl font-semibold mb-3 text-[var(--text-accent)]">Ảnh nhân vật tham chiếu</h2>
                
                <div className="flex flex-col gap-3 p-4 bg-[var(--background-primary)] rounded-lg mb-4">
                    <label className="text-sm text-[var(--text-primary)]">Tạo nhân vật bằng AI</label>
                    <textarea 
                        value={characterGenPrompt}
                        onChange={(e) => onCharacterGenPromptChange(e.target.value)}
                        placeholder="VD: Một cô bé 5 tuổi, tóc đen, mặc váy hồng..."
                        className="w-full p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]"
                        rows={2}
                    />
                    <div className="flex flex-wrap gap-2">
                        {CHARACTER_CONTEXT_ASPECT_RATIOS.map(ratio => (
                            <button key={ratio} onClick={() => onCharacterGenAspectRatioChange(ratio)} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${ characterGenAspectRatio === ratio ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : 'bg-[var(--background-tertiary)] text-[var(--text-primary)] hover:bg-[var(--background-interactive)]' }`}>
                                {ratio}
                            </button>
                        ))}
                    </div>
                    <button onClick={onGenerateCharacter} disabled={isGeneratingCharacter} className="w-full mt-1 bg-[var(--background-tertiary)] text-[var(--text-accent)] font-semibold border border-[var(--border-primary)] py-2 px-4 rounded-lg hover:bg-[var(--background-interactive)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2">
                        {isGeneratingCharacter && <SpinnerIcon />}
                        {isGeneratingCharacter ? 'Đang tạo...' : 'Tạo nhân vật'}
                    </button>
                    {generatedCharacter.previewUrl && (
                        <div className="mt-3 p-3 bg-black/10 rounded-lg">
                            <img src={generatedCharacter.previewUrl} alt="Generated Character" className="w-full max-w-[250px] mx-auto h-full object-cover rounded-md"/>
                             <div className="flex items-center justify-center gap-4 mt-3">
                                <button onClick={() => onPreview(generatedCharacter.previewUrl!)} className="relative group p-2 bg-[var(--background-interactive)] rounded-full text-[var(--text-on-accent)] hover:bg-[var(--background-interactive-hover)] transition-colors" aria-label="Xem trước">
                                    <ViewIcon />
                                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-[var(--background-secondary)] text-[var(--text-primary)] text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">Xem trước</span>
                                </button>
                                <a href={generatedCharacter.previewUrl} download={`generated-character-${Date.now()}.png`} className="relative group p-2 bg-[var(--background-interactive)] rounded-full text-[var(--text-on-accent)] hover:bg-[var(--background-interactive-hover)] transition-colors" aria-label="Tải xuống">
                                    <DownloadIcon />
                                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-[var(--background-secondary)] text-[var(--text-primary)] text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">Tải xuống</span>
                                </a>
                                <button onClick={() => onOpenEditModal(generatedCharacter.file!, 'generatedCharacter')} className="relative group p-2 bg-[var(--background-interactive)] rounded-full text-[var(--text-on-accent)] hover:bg-[var(--background-interactive-hover)] transition-colors" aria-label="Chỉnh sửa">
                                    <EditIcon />
                                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-[var(--background-secondary)] text-[var(--text-primary)] text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">Chỉnh sửa</span>
                                </button>
                            </div>
                            <div className="relative mt-3">
                                <button onClick={() => setIsAssignmentMenuOpen(!isAssignmentMenuOpen)} className="w-full bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-semibold py-2 px-3 rounded-md hover:bg-[var(--accent-primary-hover)] transition-colors text-sm">
                                    Gán cho nhân vật...
                                </button>
                                {isAssignmentMenuOpen && (
                                    <div className="absolute bottom-full mb-2 w-full bg-[var(--background-secondary)] rounded-md shadow-lg p-2 z-10 flex flex-col gap-1">
                                        {characters.map(char => (
                                            <button key={char.id} onClick={() => { onAssignCharacter(char.id); setIsAssignmentMenuOpen(false); }} className="w-full text-left bg-[var(--background-tertiary)] text-[var(--text-primary)] py-1 px-2 rounded-md hover:bg-[var(--accent-primary)] hover:text-[var(--text-on-accent)] transition-colors text-sm">
                                                Nhân vật {char.id}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2 my-1">
                    <hr className="flex-grow border-[var(--border-primary)]"/>
                    <span className="text-[var(--text-secondary)] text-sm">hoặc</span>
                    <hr className="flex-grow border-[var(--border-primary)]"/>
                </div>

                <div>
                    <label className="text-sm text-[var(--text-primary)] mb-2 block">Tải ảnh có sẵn</label>
                     <div className="grid grid-cols-3 gap-4">
                        {characters.map((char, index) => (
                            <div 
                                key={char.id} 
                                className="flex flex-col items-center gap-2"
                                draggable={!!char.previewUrl}
                                onDragStart={(e) => handleDragStart(e, index)}
                                onDragOver={(e) => handleDragOver(e, index)}
                                onDragLeave={handleDragLeave}
                                onDrop={() => handleDrop(index)}
                            >
                                <div className={`relative w-full cursor-pointer group transition-all duration-300 rounded-lg ${dragOverIndex === index ? 'ring-2 ring-[var(--border-accent)]' : ''}`} onClick={() => onCharacterSelect(char.id)}>
                                    {char.previewUrl && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onCharacterImageRemove(char.id);
                                            }}
                                            className="absolute top-2 left-2 z-20 p-1.5 bg-red-600/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 hover:bg-red-700"
                                            title={`Xóa ảnh nhân vật ${char.id}`}
                                        >
                                            <TrashIcon />
                                        </button>
                                    )}
                                    <div className={`w-full aspect-square rounded-lg overflow-hidden border-2 transition-all duration-300 ${char.isSelected ? 'border-[var(--border-accent)]' : 'border-[var(--border-primary)]'}`}>
                                        <ImageUploader ref={uploaderRefs[index]} id={`char-${char.id}`} placeholderLabel="+ Tải ảnh lên" previewUrl={char.previewUrl} onUpload={(file) => onCharacterImageUpload(char.id, file)} isCharacter={true}>
                                            {char.previewUrl && (
                                                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-70 transition-opacity duration-300 flex items-center justify-center gap-2">
                                                    <button onClick={(e) => { e.stopPropagation(); onPreview(char.previewUrl!);}} className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 hover:bg-black/60" aria-label="Xem trước">
                                                        <ViewIcon />
                                                        <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Xem trước</span>
                                                    </button>
                                                    <a href={char.previewUrl} download={`character-${char.id}.png`} className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-75 hover:bg-black/60" aria-label="Tải xuống">
                                                        <DownloadIcon />
                                                        <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Tải xuống</span>
                                                    </a>
                                                    <button onClick={(e) => { e.stopPropagation(); onOpenEditModal(char.file!, 'characterSlot', char.id);}} className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-150 hover:bg-black/60" aria-label="Chỉnh sửa">
                                                        <EditIcon />
                                                        <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Chỉnh sửa</span>
                                                    </button>
                                                    <button onClick={(e) => { e.stopPropagation(); uploaderRefs[index].current?.click(); }} className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-200 hover:bg-black/60" aria-label="Thay thế">
                                                        <ReplaceIcon />
                                                        <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Thay thế</span>
                                                    </button>
                                                </div>
                                            )}
                                        </ImageUploader>
                                    </div>
                                    {char.isSelected && (
                                        <div className="absolute top-2 right-2 bg-[var(--accent-primary)] text-[var(--text-on-accent)] rounded-full p-1 pointer-events-none"><CheckIcon /></div>
                                    )}
                                </div>
                                <p className="text-sm text-[var(--text-primary)]">Nhân vật {char.id}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div>
                <h2 className="text-xl font-semibold mb-3 text-[var(--text-accent)]">Bối cảnh tham chiếu</h2>
                <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-3 p-4 bg-[var(--background-primary)] rounded-lg">
                        <label htmlFor="context-prompt" className="text-sm text-[var(--text-primary)]">Mô tả bối cảnh tham chiếu (AI sẽ tạo)</label>
                        <textarea id="context-prompt" value={contextPrompt} onChange={(e) => onContextPromptChange(e.target.value)} placeholder="VD: Một sân chơi mầm non đầy nắng với cầu trượt màu đỏ..." className="w-full p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]" rows={2}/>
                         <div className="flex flex-wrap gap-2">
                            {CHARACTER_CONTEXT_ASPECT_RATIOS.map(ratio => (
                                <button key={ratio} onClick={() => onContextGenAspectRatioChange(ratio)} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${ contextGenAspectRatio === ratio ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : 'bg-[var(--background-tertiary)] text-[var(--text-primary)] hover:bg-[var(--background-interactive)]' }`}>{ratio}</button>
                            ))}
                        </div>
                        <button onClick={onGenerateContext} disabled={isGeneratingContext} className="w-full mt-1 bg-[var(--background-tertiary)] text-[var(--text-accent)] font-semibold border border-[var(--border-primary)] py-2 px-4 rounded-lg hover:bg-[var(--background-interactive)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2">
                            {isGeneratingContext ? <SpinnerIcon /> : null}
                            {isGeneratingContext ? 'Đang tạo...' : 'Tạo bối cảnh'}
                        </button>
                    </div>
                     <div className="flex items-center gap-2">
                        <hr className="flex-grow border-[var(--border-primary)]"/>
                        <span className="text-[var(--text-secondary)] text-sm">hoặc</span>
                        <hr className="flex-grow border-[var(--border-primary)]"/>
                    </div>
                     <ImageUploader ref={contextUploaderRef} id="context" placeholderLabel="Tải ảnh nền" previewUrl={context.previewUrl} onUpload={onContextImageUpload} isCharacter={false}>
                        {context.previewUrl && (
                             <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-60 transition-opacity duration-300 flex items-center justify-center rounded-md gap-4">
                                <button onClick={(e) => { e.stopPropagation(); onOpenEditModal(context.file!, 'context'); }} className="relative group/btn px-4 py-2 bg-black/40 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 backdrop-blur-sm flex items-center gap-2">
                                    <EditIcon /> Sửa
                                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Chỉnh sửa</span>
                                </button>
                                <button onClick={(e) => { e.stopPropagation(); contextUploaderRef.current?.click(); }} className="relative group/btn px-4 py-2 bg-black/40 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 backdrop-blur-sm flex items-center gap-2">
                                    <ReplaceIcon /> Thay đổi
                                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Thay đổi ảnh</span>
                                </button>
                            </div>
                        )}
                     </ImageUploader>
                    {context.previewUrl && context.previewUrl === lastGeneratedContextUrl && (
                         <div className="flex items-center justify-center gap-4 mt-3">
                            <button onClick={() => onPreview(context.previewUrl!)} className="relative group p-2 bg-[var(--background-interactive)] rounded-full text-[var(--text-on-accent)] hover:bg-[var(--background-interactive-hover)] transition-colors" aria-label="Xem trước">
                                <ViewIcon />
                                <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-[var(--background-secondary)] text-[var(--text-primary)] text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">Xem trước</span>
                            </button>
                            <a href={context.previewUrl} download={`generated-context-${Date.now()}.png`} className="relative group p-2 bg-[var(--background-interactive)] rounded-full text-[var(--text-on-accent)] hover:bg-[var(--background-interactive-hover)] transition-colors" aria-label="Tải xuống">
                                <DownloadIcon />
                                <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-[var(--background-secondary)] text-[var(--text-primary)] text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">Tải xuống</span>
                            </a>
                            <button onClick={() => onOpenEditModal(context.file!, 'context')} className="relative group p-2 bg-[var(--background-interactive)] rounded-full text-[var(--text-on-accent)] hover:bg-[var(--background-interactive-hover)] transition-colors" aria-label="Chỉnh sửa">
                                <EditIcon />
                                <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-[var(--background-secondary)] text-[var(--text-primary)] text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">Chỉnh sửa</span>
                            </button>
                        </div>
                    )}
                    <label className="flex items-center gap-2 text-sm text-[var(--text-primary)] cursor-pointer mt-2">
                        <input type="checkbox" checked={context.use} onChange={onContextUseToggle} className="form-checkbox h-4 w-4 text-[var(--accent-primary)] bg-[var(--background-tertiary)] border-[var(--border-primary)] rounded focus:ring-[var(--accent-primary)]"/>
                        Sử dụng bối cảnh này
                    </label>
                </div>
            </div>

            <div className="flex flex-col gap-4">
                 <div>
                    <h2 className="text-xl font-semibold mb-3 text-[var(--text-accent)]">Câu lệnh chính</h2>
                    <textarea value={prompt} onChange={(e) => onPromptChange(e.target.value)} placeholder="Mô tả hành động, bối cảnh, hoặc bố cục bạn muốn..." className="w-full h-28 p-3 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]" rows={5}/>
                 </div>
                 <div>
                    <h2 className="text-xl font-semibold mb-3 text-[var(--text-accent)]">Câu lệnh phủ định (Tùy chọn)</h2>
                    <textarea value={negativePrompt} onChange={(e) => onNegativePromptChange(e.target.value)} placeholder="Những thứ bạn không muốn xuất hiện trong ảnh..." className="w-full p-3 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]" rows={2}/>
                 </div>
            </div>
            
            <div className="mt-auto flex flex-col gap-4">
                 <div>
                    <h2 className="text-xl font-semibold mb-3 text-[var(--text-accent)]">Tỷ lệ khung hình</h2>
                    <div className="flex flex-wrap gap-2">
                        {ASPECT_RATIOS.map(ratio => (
                            <button key={ratio} onClick={() => onAspectRatioChange(ratio)} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${ aspectRatio === ratio ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : 'bg-[var(--background-tertiary)] text-[var(--text-primary)] hover:bg-[var(--background-interactive)]' }`}>
                                {ratio}
                            </button>
                        ))}
                    </div>
                </div>
                 <button onClick={onGenerate} disabled={isLoading} className="w-full bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] text-white font-bold py-3 px-4 rounded-lg hover:from-[var(--cta-gradient-from-hover)] hover:to-[var(--cta-gradient-to-hover)] disabled:from-gray-500 disabled:to-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2">
                    {isLoading && <SpinnerIcon />}
                    {isLoading ? 'Đang xử lý...' : 'Tạo ảnh'}
                 </button>
            </div>
        </div>
    );
};