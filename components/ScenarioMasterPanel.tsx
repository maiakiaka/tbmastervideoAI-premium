import React, { useState, useCallback, useRef, useEffect } from 'react';
import { generateMasterScript, generateVeo3Prompt, rewriteVeo3Prompt } from '../services/geminiService';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { DocumentTextIcon } from './icons/DocumentTextIcon';
import { UploadIcon } from './icons/UploadIcon';
import { CheckIcon } from './icons/CheckIcon';
import type { CharacterSlot, GeneratedImage } from '../types';
import { SaveIcon } from './icons/SaveIcon';
import { PhotoIcon } from './icons/PhotoIcon';
import { ViewIcon } from './icons/ViewIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { PlusIcon } from './icons/PlusIcon';
import { VideoIcon } from './icons/VideoIcon';

const EditIcon: React.FC<{className?: string}> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-4 w-4"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z" />
    </svg>
);

const FlowIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
    </svg>
);

const XCircleIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

const SmallClipboardIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
);

const ChevronDownIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-5 w-5"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
    </svg>
);

const VIDEO_STYLES = [
    { 
        value: '3d_animation_cgi', 
        label: '3D Animation (CGI)', 
        englishPrompt: '3D Animation, CGI',
        description: 'Dạng hoạt hình được dựng hoàn toàn bằng đồ họa máy tính 3 chiều (CGI).',
        characteristics: 'Hình ảnh có chiều sâu, chuyển động thật, có thể mô phỏng vật lý ánh sáng – da – vải – tóc.',
        applications: 'Phim hoạt hình, quảng cáo, game cinematic, sản phẩm giới thiệu công nghệ.'
    },
    { 
        value: 'pixar_style_3d', 
        label: 'Pixar-style 3D', 
        englishPrompt: 'Pixar-style 3D animation',
        description: 'Phong cách 3D hoạt hình nổi tiếng của Pixar – giàu cảm xúc, ánh sáng mềm, nhân vật sống động như người thật nhưng vẫn dễ thương.',
        characteristics: 'Tông màu ấm, ánh sáng “dreamy”, chuyển động tinh tế, biểu cảm nhân vật cực kỳ tự nhiên.',
        applications: 'Phim gia đình, quảng cáo nhân văn, video thương hiệu.'
    },
    {
        value: '3d_chibi', 
        label: '3D Chibi', 
        englishPrompt: '3D Chibi style',
        description: 'Dạng 3D với nhân vật được tạo hình “chibi” – đầu to, thân nhỏ, dễ thương.',
        characteristics: 'Màu sắc tươi, nét bo tròn, nhấn vào biểu cảm ngộ nghĩnh.',
        applications: 'Game mobile, phim thiếu nhi, video ngắn vui nhộn.'
    },
    {
        value: 'live_action', 
        label: 'Live Action (Siêu thực)', 
        englishPrompt: 'Live Action, photorealistic',
        description: 'Quay bằng người thật, bối cảnh thật, ánh sáng thật.',
        characteristics: 'Tính chân thực, cảm xúc tự nhiên, đôi khi kết hợp CGI.',
        applications: 'Phim điện ảnh, TVC thương hiệu, video thời trang.'
    },
    {
        value: 'film_noir', 
        label: 'Film Noir', 
        englishPrompt: 'Film Noir style, black and white, high contrast shadows',
        description: 'Phong cách điện ảnh đen trắng cổ điển, đặc trưng bởi ánh sáng tương phản mạnh và tông u ám.',
        characteristics: 'Ánh sáng chiaroscuro, bóng đổ sâu, khung hình nghiêng, cảm giác tội phạm – bí ẩn.',
        applications: 'Phim trinh thám, nghệ thuật, video âm nhạc retro.'
    },
    {
        value: 'bw_minimalism', 
        label: 'Black & White Minimalism', 
        englishPrompt: 'Black & White Minimalism, monochrome, high contrast',
        description: 'Dạng video đơn sắc, ít chi tiết, tập trung vào ánh sáng – hình khối.',
        characteristics: 'Gợi cảm xúc mạnh mẽ, mang hơi hướng nhiếp ảnh nghệ thuật.',
        applications: 'Quảng cáo thời trang, video nghệ sĩ, short film.'
    },
    {
        value: '2d_traditional', 
        label: '2D Traditional Animation', 
        englishPrompt: '2D Traditional Animation, classic Disney style, Ghibli style',
        description: 'Hoạt hình vẽ tay khung hình nối tiếp, phong cách cổ điển của Disney, Ghibli.',
        characteristics: 'Nét vẽ mềm, màu nước, chuyển động giàu cảm xúc.',
        applications: 'Phim hoạt hình cảm động, truyện dân gian, video kể chuyện.'
    },
    {
        value: 'anime', 
        label: 'Anime Style', 
        englishPrompt: 'Anime style, Japanese animation',
        description: 'Phong cách hoạt hình Nhật Bản, thường có đôi mắt to, tóc nhiều lớp, ánh sáng lens flare nhẹ.',
        characteristics: 'Màu tươi, hiệu ứng “soul line”, góc máy động.',
        applications: 'Phim anime, AMV, quảng cáo dành cho Gen Z.'
    },
    {
        value: 'semi_realistic_3d', 
        label: 'Semi-realistic 3D (Bán siêu thực)', 
        englishPrompt: 'Semi-realistic 3D, stylized realism',
        description: 'Pha trộn giữa hoạt hình và hiện thực – nhân vật thật nhưng có tính stylize.',
        characteristics: 'Ánh sáng chân thực, texture mịn, da hơi stylized.',
        applications: 'Game cinematic, quảng cáo công nghệ, short film.'
    },
    {
        value: 'stop_motion', 
        label: 'Stop Motion', 
        englishPrompt: 'Stop Motion animation, claymation style',
        description: 'Dùng vật thể thật (đồ chơi, đất sét) chụp từng khung hình tạo chuyển động.',
        characteristics: 'Rung nhẹ, hiệu ứng “handmade”, cảm giác gần gũi.',
        applications: 'Quảng cáo sáng tạo, phim nghệ thuật, video kể chuyện thủ công.'
    },
    {
        value: 'origami_diorama', 
        label: 'Origami / Diorama', 
        englishPrompt: 'Origami / Diorama style, papercraft world',
        description: 'Dạng mô phỏng thế giới mini từ giấy hoặc chất liệu thủ công.',
        characteristics: 'Màu pastel, texture giấy, ánh sáng mềm, chuyển động nhẹ nhàng.',
        applications: 'TVC dễ thương, video giáo dục, hoạt hình stop motion.'
    },
    {
        value: 'surreal_dreamlike', 
        label: 'Surreal / Dreamlike', 
        englishPrompt: 'Surreal, Dreamlike, abstract style',
        description: 'Hình ảnh phi thực tế, như trong mơ hoặc tưởng tượng.',
        characteristics: 'Không gian phi logic, hiệu ứng tan biến, bay lơ lửng.',
        applications: 'MV ca nhạc, phim nghệ thuật, video thiền – sáng tạo.'
    },
    {
        value: 'hyperrealism_3d', 
        label: 'Hyperrealism (Siêu thực 3D)', 
        englishPrompt: 'Hyperrealistic 3D, photorealistic CGI rendering',
        description: 'Render hoặc quay sao cho hình ảnh giống thật đến mức khó phân biệt.',
        characteristics: 'Ánh sáng vật lý chuẩn, chất liệu cực chi tiết (da, kính, nước).',
        applications: 'Quảng cáo sản phẩm cao cấp, video kỹ thuật, CGI mô phỏng.'
    },
    {
        value: 'cyberpunk', 
        label: 'Cyberpunk / Tech Futuristic', 
        englishPrompt: 'Cyberpunk, Tech Futuristic, neon lighting, futuristic city',
        description: 'Chủ đề tương lai, neon, đô thị tối, phản chiếu ánh sáng điện tử.',
        characteristics: 'Màu tím – xanh – đỏ, bầu không khí công nghệ lạnh.',
        applications: 'Phim sci-fi, MV điện tử, game cinematic.'
    },
    {
        value: 'vintage_retro', 
        label: 'Vintage / Retro', 
        englishPrompt: 'Vintage, Retro style, 60s-90s film aesthetic',
        description: 'Tái hiện phong cách thập niên 60–90 qua màu phim, nhiễu, filter cũ.',
        characteristics: 'Tông vàng nâu, grain, light leak, motion nhẹ.',
        applications: 'MV, vlog, short nostalgic film.'
    },
    {
        value: 'motion_graphic', 
        label: 'Motion Graphic / Flat 2D', 
        englishPrompt: 'Motion Graphic, Flat 2D animation style',
        description: 'Dạng video đồ họa chuyển động, biểu tượng và text là chính.',
        characteristics: 'Phẳng, rõ, animation nhanh, nhịp nhàng.',
        applications: 'Giải thích sản phẩm, intro công ty, video giáo dục.'
    },
    {
        value: 'cartoon_comic', 
        label: 'Cartoon Style (Comic Look)', 
        englishPrompt: 'Cartoon Style, Comic book art style, pop art',
        description: 'Mô phỏng truyện tranh – có viền đậm, tô màu khối.',
        characteristics: 'Hình ảnh “pop”, màu tươi, chuyển động đơn giản.',
        applications: 'TVC vui, hoạt hình giải trí, social media content.'
    },
    {
        value: 'cinematic_realism', 
        label: 'Cinematic Realism', 
        englishPrompt: 'Cinematic Realism, shallow depth of field, naturalistic lighting',
        description: 'Dùng kỹ thuật quay phim điện ảnh thật (depth of field, camera motion).',
        characteristics: 'Ánh sáng naturalistic, màu phim điện ảnh, bố cục khung hình storytelling.',
        applications: 'Trailer, phim ngắn, MV.'
    },
    {
        value: 'stylized_3d', 
        label: 'Stylized 3D (Artistic Render)', 
        englishPrompt: 'Stylized 3D, artistic render, non-photorealistic rendering',
        description: 'Không cố tái hiện hiện thực, mà tạo phong cách nghệ thuật riêng bằng 3D.',
        characteristics: 'Texture brush, vật liệu phi thực tế, màu độc đáo.',
        applications: 'Game indie, video sáng tạo, intro thương hiệu.'
    },
    {
        value: 'watercolor_oil', 
        label: 'Watercolor / Oil Painting Animation', 
        englishPrompt: 'Watercolor animation style, Oil Painting animation style, visible brushstrokes',
        description: 'Video được tạo từ chất liệu cọ vẽ – màu nước hoặc sơn dầu.',
        characteristics: 'Độ loang, brushstroke, hiệu ứng run nhẹ, mộng mị.',
        applications: 'Phim ngắn nghệ thuật, intro kể chuyện, MV trữ tình.'
    },
];

const IMAGE_SAVE_PRESETS = [
    { value: 'byProject', label: 'Lưu ảnh theo dự án', description: 'Tên tệp ảnh sẽ được định dạng theo tên dự án, số thứ tự cảnh và tên cảnh. Ví dụ: `DuAnCuaToi-Canh-1-NhanVatDiDao.png`. Rất tốt cho việc quản lý.' },
    { value: 'byNumber', label: 'Lưu ảnh theo số', description: 'Tên tệp ảnh sẽ chỉ là số thứ tự của cảnh. Ví dụ: `1.png`, `2.png`. Tiện lợi cho việc sử dụng trong các công cụ dựng video cần ảnh theo thứ tự.' }
];

const AUTOMATION_PRESETS = [
    { value: 'withVeo', label: 'Tạo prompt Veo3 json', description: 'Sau khi tạo ảnh cho mỗi cảnh, AI sẽ tự động tạo thêm một prompt JSON chi tiết, sẵn sàng để sử dụng với mô hình tạo video Veo3.' },
    { value: 'noVeo', label: 'Không tạo prompt Veo3 json', description: 'Chỉ tạo ảnh cho mỗi cảnh. Tùy chọn này nhanh hơn nếu bạn không có ý định tạo video bằng Veo3.' }
];

const ASPECT_RATIOS = ['16:9', '9:16', '2:3', '3:2', '1:1', '4:3', '3:4'];

const parseCharacterTitle = (script: string, characterId: number): string => {
    const regex = new RegExp(`Nhân vật\\s*\\[?\\s*${characterId}\\s*\\]?\\s*\\(([^)]+)\\)`, 'i');
    const match = script.match(regex);
    if (match && match[1]) {
        return `Nhân vật ${characterId} (${match[1]})`;
    }
    return `Nhân vật ${characterId}`;
};

const getAspectRatioClass = (ratio: string) => {
    switch (ratio) {
        case '16:9': return 'aspect-[16/9]';
        case '9:16': return 'aspect-[9/16]';
        case '4:3': return 'aspect-[4/3]';
        case '3:4': return 'aspect-[3/4]';
        case '1:1': return 'aspect-square';
        case '3:2': return 'aspect-[3/2]';
        case '2:3': return 'aspect-[2/3]';
        default: return 'aspect-video';
    }
};

const sanitizeFilename = (name: string): string => {
    // Replace invalid filename characters with a hyphen and collapse multiple hyphens
    return name.replace(/[\s/\\?%*:|"<>]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
};

const StyledPreamble: React.FC<{ text: string }> = ({ text }) => {
    if (!text) return null;

    // Regex to split the text by our target headers, while keeping the headers in the resulting array.
    const parts = text.split(/(^\*\*Bước \d+:.*? \*\*|^\*\*Phần Mở Đầu \(Tổng Quan Nhân Vật\)\*\*)/im).filter(part => part && part.trim() !== '');

    return (
        <div className="whitespace-pre-wrap text-[var(--text-primary)] font-sans text-sm">
            {parts.map((part, index) => {
                const trimmedPart = part.trim();
                if (trimmedPart.startsWith('**Bước')) {
                    return (
                        <strong key={index} className="block text-lg my-3 text-[var(--text-accent)]">
                            {trimmedPart.replace(/\*\*/g, '')}
                        </strong>
                    );
                }
                if (trimmedPart.startsWith('**Phần Mở Đầu')) {
                    return (
                        <strong key={index} className="block text-lg my-3 text-red-700 dark:text-red-500">
                            {trimmedPart.replace(/\*\*/g, '')}
                        </strong>
                    );
                }
                // Using <pre> inside a <div> to maintain whitespace for regular text blocks
                return <pre key={index} className="font-sans">{part}</pre>;
            })}
        </div>
    );
};

interface CharacterPromptBlockProps {
    characterId: number;
    promptText: string;
    onPromptChange: (newText: string) => void;
    onRequestGenerate: (characterId: number, prompt: string, aspectRatio: string) => void;
    isGenerating: boolean;
    isGenerated: boolean;
    aspectRatio: string;
}

const CharacterPromptBlock: React.FC<CharacterPromptBlockProps> = ({ 
    characterId, 
    promptText, 
    onPromptChange,
    onRequestGenerate, 
    isGenerating, 
    isGenerated,
    aspectRatio
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedText, setEditedText] = useState(promptText);
    const [copied, setCopied] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        setEditedText(promptText);
    }, [promptText]);

    useEffect(() => {
        if (isEditing && textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [isEditing, editedText]);

    const handleCopy = () => {
        navigator.clipboard.writeText(isEditing ? editedText : promptText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };
    
    const handleGenerateClick = () => {
        onRequestGenerate(characterId, promptText, aspectRatio);
    };

    const handleSave = () => {
        onPromptChange(editedText);
        setIsEditing(false);
    };

    return (
        <div className="my-2 p-4 border border-[var(--border-primary)] rounded-lg bg-[var(--background-tertiary)] relative group">
            <div className="absolute top-2 right-2 z-10 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                {isEditing ? (
                    <button
                        onClick={handleSave}
                        className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
                    >
                        <SaveIcon className="h-4 w-4" />
                        Lưu
                    </button>
                ) : (
                    <button
                        onClick={() => setIsEditing(true)}
                        className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold bg-[var(--background-interactive)] text-[var(--text-accent)] rounded-md hover:bg-[var(--background-interactive-hover)] transition-colors"
                    >
                        <EditIcon className="h-4 w-4" />
                        Sửa
                    </button>
                )}
                <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold bg-[var(--background-interactive)] text-[var(--text-accent)] rounded-md hover:bg-[var(--background-interactive-hover)] transition-colors"
                >
                    <SmallClipboardIcon />
                    {copied ? 'Đã sao chép!' : 'Sao chép'}
                </button>
            </div>
            
            {isEditing ? (
                <textarea
                    ref={textareaRef}
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    className="whitespace-pre-wrap text-sm font-sans text-[var(--text-primary)] mb-3 w-full p-2 bg-[var(--background-primary)] border border-[var(--border-primary)] rounded-md focus:ring-1 focus:ring-[var(--border-accent)] transition-all resize-none overflow-hidden"
                    autoFocus
                />
            ) : (
                <pre className="whitespace-pre-wrap text-sm font-sans text-[var(--text-primary)] mb-3 w-full p-2 bg-[var(--background-primary)] border border-transparent rounded-md">
                    {promptText}
                </pre>
            )}

            <button 
                onClick={handleGenerateClick} 
                disabled={isGenerating || isEditing}
                title={isEditing ? "Vui lòng lưu thay đổi trước khi tạo nhân vật" : ""}
                className={`w-full mt-3 font-semibold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 ${
                    isGenerated
                        ? 'bg-[var(--background-interactive)] text-[var(--text-primary)] hover:bg-[var(--background-interactive-hover)] disabled:opacity-50 disabled:cursor-not-allowed'
                        : 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed'
                }`}
            >
                {isGenerating && <SpinnerIcon />}
                {isGenerating ? `Đang tạo (${aspectRatio})...` : (isGenerated ? `Tạo lại (${aspectRatio})` : `Tạo nhân vật (${aspectRatio})`)}
            </button>
        </div>
    );
};

const getSceneContextText = (sceneText: string): string => {
    const contextRegex = /Bối cảnh:\s*([\s\S]*?)(?=\nNhân vật:|\nHành động sau đó:|\nGợi ý góc quay:|$)/i;
    const match = sceneText.match(contextRegex);
    return match ? match[1].trim().toLowerCase() : ''; // return lowercase for case-insensitive comparison
};

const parseSceneForImageGen = (sceneText: string) => {
    const promptRegex = /(Bối cảnh:[\s\S]*?)(?=Lời thoại:|Hành động sau đó:|Gợi ý góc quay:|$)/i;
    const promptMatch = sceneText.match(promptRegex);
    const prompt = promptMatch ? promptMatch[0].trim() : '';

    const charIdRegex = /Nhân vật\s*\[?\s*(\d+)\s*\]?/gi;
    const characterIds: number[] = [];
    let match;
    while ((match = charIdRegex.exec(sceneText)) !== null) {
        characterIds.push(parseInt(match[1], 10));
    }
    
    return { prompt, characterIds: [...new Set(characterIds)] }; // Remove duplicates
};


const getSceneName = (sceneText: string, sceneIndex: number): string => {
    const nameRegex = /Cảnh\s*\[?\s*\d+\s*\]?:\s*(.*?)\s*\(/i;
    const match = sceneText.match(nameRegex);
    return match ? match[1].trim() : `Canh-${sceneIndex + 1}`;
};


interface SceneCardProps {
    sceneIndex: number;
    sceneText: string;
    characters: CharacterSlot[];
    generatedImage: GeneratedImage | null;
    isGenerating: boolean;
    onGenerate: (sceneIndex: number, prompt: string, characterRefs: CharacterSlot[], aspectRatio: string, contextImageFile: File | null) => void;
    onError: (error: string | null) => void;
    onOpenEditModal: (file: File, index: number, characterReferences: CharacterSlot[]) => void;
    onPreview: (url: string) => void;
    projectName: string;
    onSceneUpdate: (sceneIndex: number, newText: string) => void;
    
    veo3Prompt: string | null;
    isGeneratingVeo3: boolean;
    onGenerateVeo3: (sceneIndex: number, sceneScript: string, sceneImage: GeneratedImage, characterRefs: CharacterSlot[], aspectRatio: string) => void;
    onOpenVeo3Modal: (sceneIndex: number) => void;
    aspectRatio: string;
    allScenesText: string[];
    sceneImages: Record<number, GeneratedImage | null>;
    masterImageSavePreset: 'byProject' | 'byNumber';
}

const SceneCard: React.FC<SceneCardProps> = ({ 
    sceneIndex, sceneText, characters, generatedImage, 
    isGenerating, onGenerate, onError, onOpenEditModal, onPreview, projectName, onSceneUpdate,
    veo3Prompt, isGeneratingVeo3, onGenerateVeo3, onOpenVeo3Modal,
    aspectRatio, allScenesText, sceneImages, masterImageSavePreset
 }) => {
    const { prompt, characterIds } = parseSceneForImageGen(sceneText);
    const [copied, setCopied] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editedText, setEditedText] = useState(sceneText);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    
    const hasVeo3Prompt = !!veo3Prompt;

    useEffect(() => {
        setEditedText(sceneText);
    }, [sceneText]);

    useEffect(() => {
        if (isEditing && textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [isEditing, editedText]);

    const handleSave = () => {
        onSceneUpdate(sceneIndex, editedText);
        setIsEditing(false);
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(isEditing ? editedText : sceneText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const characterRefs = characterIds
            .map(id => characters.find(c => c.id === id))
            .filter((c): c is CharacterSlot => c !== undefined);

    const handleGenerate = () => {
        onError(null);
        
        const missingCharacters = characterRefs.filter(c => !c.file);
        if (missingCharacters.length > 0) {
            onError(`Vui lòng tạo hoặc tải ảnh cho các nhân vật: ${missingCharacters.map(c => `Nhân vật ${c.id}`).join(', ')} trước khi tạo ảnh cho cảnh này.`);
            return;
        }

        let contextImageFile: File | null = null;
        if (sceneIndex > 0) {
            const currentContext = getSceneContextText(sceneText);
            const prevImage = sceneImages[sceneIndex - 1];

            // New logic: if the context starts with "Như cảnh trước" (in lowercase), use the previous image.
            if (currentContext.startsWith('như cảnh trước') && prevImage?.file) {
                contextImageFile = prevImage.file;
            }
        }

        onGenerate(sceneIndex, prompt, characterRefs, aspectRatio, contextImageFile);
    };

    const handleVeo3ButtonClick = () => {
        if (veo3Prompt) {
            onOpenVeo3Modal(sceneIndex);
        } else if (generatedImage) {
            onError(null);
            onGenerateVeo3(sceneIndex, sceneText, generatedImage, characterRefs, aspectRatio);
        }
    };
    
    const handleSendToFlow = () => {
        if (!veo3Prompt) {
            onError('Vui lòng tạo hoặc sửa prompt Veo3 trước khi gửi qua Flow.');
            return;
        }

        navigator.clipboard.writeText(veo3Prompt)
            .then(() => {
                window.open('https://labs.google/fx/vi/tools/flow', '_blank', 'noopener,noreferrer');
            })
            .catch(err => {
                console.error('Failed to copy prompt to clipboard:', err);
                onError('Không thể sao chép prompt. Vui lòng kiểm tra quyền truy cập clipboard và thử lại.');
            });
    };

    const handleDownload = async () => {
        if (!generatedImage?.previewUrl || !generatedImage?.file) return;

        try {
            const response = await fetch(generatedImage.previewUrl);
            const blob = await response.blob();
            
            let suggestedName: string;
            if (masterImageSavePreset === 'byNumber') {
                const extension = generatedImage.file.type.split('/')[1] || 'png';
                suggestedName = `${sceneIndex + 1}.${extension}`;
            } else { // 'byProject'
                const sceneName = getSceneName(sceneText, sceneIndex);
                suggestedName = `${sanitizeFilename(projectName)}-Canh-${sceneIndex + 1}-${sanitizeFilename(sceneName)}.png`;
            }
            
            // Use the reliable anchor tag download method
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = suggestedName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
        } catch (err) {
            console.error("Error saving scene image:", err);
            onError("Không thể tải ảnh xuống. Vui lòng thử lại.");
        }
    };

    return (
        <div className="bg-[var(--background-secondary)] border border-[var(--border-primary)] p-4 rounded-lg shadow-sm relative group" style={{boxShadow: `0 1px 2px 0 var(--shadow-color)`}}>
             <div className="absolute top-2 right-2 z-10 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                {isEditing ? (
                    <button
                        onClick={handleSave}
                        className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
                    >
                        <SaveIcon className="h-4 w-4" />
                        Lưu & Khóa
                    </button>
                ) : (
                    <button
                        onClick={() => setIsEditing(true)}
                        className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold bg-[var(--background-interactive)] text-[var(--text-accent)] rounded-md hover:bg-[var(--background-interactive-hover)] transition-colors"
                    >
                        <EditIcon />
                        Sửa
                    </button>
                )}
                <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-2 py-1 text-xs font-semibold bg-[var(--background-interactive)] text-[var(--text-accent)] rounded-md hover:bg-[var(--background-interactive-hover)] transition-colors"
                >
                    <SmallClipboardIcon />
                    {copied ? 'Đã sao chép!' : 'Sao chép'}
                </button>
            </div>
            
            {isEditing ? (
                 <textarea
                    ref={textareaRef}
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    className="w-full p-1 bg-[var(--background-primary)] border border-[var(--border-primary)] rounded-md focus:ring-1 focus:ring-[var(--border-accent)] transition-all text-sm font-sans whitespace-pre-wrap resize-none overflow-hidden"
                />
            ) : (
                <pre className="whitespace-pre-wrap text-[var(--text-primary)] font-sans text-sm">{sceneText.trim()}</pre>
            )}

            <div className="mt-4 pt-4 border-t border-[var(--border-primary)]">
                <p className="text-base font-semibold text-[var(--text-accent)] mb-3">Tạo ảnh minh hoạ cho cảnh</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Controls */}
                    <div className="flex flex-col gap-3 justify-end h-full">
                        <div className="flex flex-col gap-2">
                             <button
                                onClick={handleGenerate}
                                disabled={isGenerating || isGeneratingVeo3 || !prompt}
                                className="w-full bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-bold py-2 px-4 rounded-lg hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                            >
                                {isGenerating ? <SpinnerIcon /> : <PhotoIcon/>}
                                {isGenerating ? 'Đang tạo...' : `Tạo ảnh (${aspectRatio})`}
                            </button>
                            {generatedImage && (
                                <button
                                    onClick={handleVeo3ButtonClick}
                                    disabled={isGeneratingVeo3 || isGenerating}
                                    className={`w-full font-semibold border py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 ${
                                        hasVeo3Prompt 
                                        ? 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 border-green-300 dark:border-green-700 hover:bg-green-200 dark:hover:bg-green-900'
                                        : 'bg-[var(--background-tertiary)] text-[var(--text-accent)] border-[var(--border-primary)] hover:bg-[var(--background-interactive)]'
                                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                                >
                                    {isGeneratingVeo3 ? <SpinnerIcon /> : (hasVeo3Prompt ? <CheckIcon className="h-5 w-5"/> : <VideoIcon />)}
                                    {isGeneratingVeo3 ? 'Đang tạo...' : (hasVeo3Prompt ? 'Xem/Sửa prompt Veo3' : 'Tạo prompt Veo3')}
                                </button>
                            )}
                             <button
                                onClick={handleSendToFlow}
                                disabled={isGenerating || isGeneratingVeo3 || !hasVeo3Prompt}
                                className={`w-full font-bold py-2 px-4 rounded-lg transition-all duration-300 flex items-center justify-center gap-2 text-sm
                                    ${hasVeo3Prompt
                                        ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-md hover:from-sky-600 hover:to-indigo-600 hover:shadow-lg transform hover:-translate-y-0.5'
                                        : 'bg-gray-200 dark:bg-slate-700 text-gray-400 dark:text-slate-500 cursor-not-allowed'
                                    }
                                    disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none`
                                }
                            >
                                <FlowIcon />
                                Gửi prompt qua Flow
                            </button>
                        </div>
                    </div>

                    {/* Image Result */}
                    <div className="w-full aspect-video bg-[var(--background-tertiary)] rounded-md flex items-center justify-center overflow-hidden">
                        {isGenerating && (
                            <div className="flex flex-col items-center text-[var(--text-secondary)]">
                                <SpinnerIcon />
                                <p className="mt-2 text-sm">Đang tạo ảnh...</p>
                            </div>
                        )}
                        {!isGenerating && generatedImage && (
                            <div className="relative w-full h-full group">
                                <img src={generatedImage.previewUrl} alt={`Scene ${sceneIndex + 1}`} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-center justify-center gap-3">
                                     <button onClick={() => onPreview(generatedImage.previewUrl!)} className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 hover:bg-black/60" aria-label="Xem trước">
                                        <ViewIcon />
                                    </button>
                                    <button onClick={handleDownload} className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-75 hover:bg-black/60" aria-label="Tải xuống">
                                        <DownloadIcon />
                                    </button>
                                    <button onClick={() => onOpenEditModal(generatedImage.file!, sceneIndex, characterRefs)} className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-150 hover:bg-black/60" aria-label="Chỉnh sửa">
                                        <EditIcon className="h-5 w-5" />
                                    </button>
                                </div>
                            </div>
                        )}
                        {!isGenerating && !generatedImage && (
                             <div className="text-center text-[var(--text-secondary)] p-4">
                                <PhotoIcon />
                                <p className="mt-2 text-sm">Ảnh minh hoạ sẽ xuất hiện ở đây</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

interface ScriptRendererProps {
    script: string;
    characters: CharacterSlot[];
    onRequestCharacterGenerate: (characterId: number, prompt: string, aspectRatio: string) => void;
    generatingCharacterIds: number[];
    onGeneratedScriptChange: (script: string) => void;
    sceneImages: Record<number, GeneratedImage | null>;
    generatingSceneIndex: number | null;
    onGenerateSceneImage: (sceneIndex: number, prompt: string, characterRefs: CharacterSlot[], aspectRatio: string, contextImageFile: File | null) => void;
    onErrorChange: (error: string | null) => void;
    onOpenEditModalForScene: (file: File, index: number, characterReferences: CharacterSlot[]) => void;
    onPreview: (url: string) => void;
    projectName: string;
    // Veo3 props
    veo3Prompts: Record<number, string>;
    isGeneratingVeo3ForScene: number | null;
    onGenerateVeo3: (sceneIndex: number, sceneScript: string, sceneImage: GeneratedImage, characterRefs: CharacterSlot[], aspectRatio: string) => void;
    onOpenVeo3Modal: (sceneIndex: number) => void;
    // Automation props
    onAutomateAll: () => void;
    automationState: { isRunning: boolean; message: string; status: 'idle' | 'running' | 'completed' | 'error' };
    masterAspectRatio: string;
    masterImageSavePreset: 'byProject' | 'byNumber';
}

interface IntroRendererProps {
    content: string;
    characters: CharacterSlot[];
    editedPrompts: Record<number, string>;
    setEditedPrompts: React.Dispatch<React.SetStateAction<Record<number, string>>>;
    onRequestCharacterGenerate: (characterId: number, prompt: string, aspectRatio: string) => void;
    generatingCharacterIds: number[];
    masterAspectRatio: string;
}

const IntroRenderer: React.FC<IntroRendererProps> = ({
    content,
    characters,
    editedPrompts,
    setEditedPrompts,
    onRequestCharacterGenerate,
    generatingCharacterIds,
    masterAspectRatio
}) => {
    if (!content || !content.trim()) return null;

    const characterBlocks = content.split(/(?=Nhân vật\s*\[?\s*\d+\s*\]?\s*\()/i).filter(s => s.trim());
    const firstBlockIndex = content.indexOf(characterBlocks[0] || '');
    const preamble = firstBlockIndex > 0 ? content.substring(0, firstBlockIndex).trim() : (characterBlocks.length > 0 ? '' : content);

    return (
        <div>
            <StyledPreamble text={preamble} />
            {characterBlocks.map((block, index) => {
                const charIdMatch = block.match(/Nhân vật\s*\[?\s*(\d+)\s*\]?/i);
                const promptMatch = block.match(/Prompt hình ảnh tham chiếu:\s*([\s\S]*)/i);
                const characterId = charIdMatch ? parseInt(charIdMatch[1], 10) : null;

                let promptText = promptMatch ? promptMatch[1].trim() : null;
                if (promptText && index === characterBlocks.length - 1) {
                    promptText = promptText.replace(/---\s*(\*\*|)\s*$/, '').trim();
                }

                const textBeforePrompt = promptMatch ? block.substring(0, promptMatch.index).trim() : block.trim();

                const character = characters.find(c => c.id === characterId);
                const isGenerated = !!character?.file;
                
                const currentPrompt = characterId !== null ? editedPrompts[characterId] ?? promptText ?? '' : '';

                return (
                    <div key={characterId || index}>
                        <pre className="whitespace-pre-wrap text-[var(--text-primary)] font-sans text-sm">{textBeforePrompt}</pre>
                        {characterId !== null && promptText && (
                            <>
                                <div className="font-semibold text-[var(--text-primary)] mt-4">Prompt hình ảnh tham chiếu:</div>
                                <CharacterPromptBlock
                                    characterId={characterId}
                                    promptText={currentPrompt}
                                    onPromptChange={(newText) => setEditedPrompts(prev => ({...prev, [characterId!]: newText}))}
                                    onRequestGenerate={onRequestCharacterGenerate}
                                    isGenerating={generatingCharacterIds.includes(characterId)}
                                    isGenerated={isGenerated}
                                    aspectRatio={masterAspectRatio}
                                />
                            </>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

const ScriptRenderer: React.FC<ScriptRendererProps> = (props) => {
    const {
        script, characters, onRequestCharacterGenerate, generatingCharacterIds,
        onGeneratedScriptChange, sceneImages,
        generatingSceneIndex, onGenerateSceneImage, onErrorChange,
        onOpenEditModalForScene, onPreview, projectName,
        veo3Prompts, isGeneratingVeo3ForScene, onGenerateVeo3, onOpenVeo3Modal,
        onAutomateAll, automationState, masterAspectRatio, masterImageSavePreset,
    } = props;
    
    const [editedPrompts, setEditedPrompts] = useState<Record<number, string>>({});

    useEffect(() => {
        setEditedPrompts({});
    }, [script]);

    if (!script) return null;

    let introPart = script;
    let scenesPart = '';

    const headerRegex = /(\s*(\*\*|)?Phần Thân Kịch Bản.*?\s*(\*\*|)?\s*)/i;
    const match = script.match(headerRegex);

    if (match && typeof match.index === 'number') {
        introPart = script.substring(0, match.index);
        scenesPart = script.substring(match.index);
    }

    const ScenesRenderer: React.FC<{ content?: string }> = ({ content }) => {
        if (!content || !content.trim()) return null;

        const headerRegex = /^(\s*(\*\*|)?Phần Thân Kịch Bản.*?\s*(\*\*|)?\s*)/i;
        const headerMatch = content.match(headerRegex);

        const sceneContent = headerMatch ? content.substring(headerMatch[0].length).trim() : content.trim();
        const scenes = sceneContent.split(/(?=Cảnh\s*\[?\s*\d+\s*\]?\s*:)/).filter(s => s.trim() !== '' && s.trim().startsWith('Cảnh'));

        if (scenes.length === 0 && !headerMatch) return null;

        const handleSceneUpdate = (updatedIndex: number, newText: string) => {
            const newScenes = scenes.map((s, i) => i === updatedIndex ? newText : s);
            const newScenesPart = (headerMatch ? headerMatch[0] : '') + newScenes.join('');
            onGeneratedScriptChange(introPart + newScenesPart);
        };

        const handleExportPrompts = () => {
            if (scenes.length === 0) {
                return;
            }

            const content = scenes.map(s => s.trim()).join('\n====\n');
            const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${sanitizeFilename(projectName)}.txt`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        };

        const handleDownloadAll = async () => {
            // FIX: Add a type guard to the filter to ensure TypeScript correctly infers the type of `item.image` as `GeneratedImage`, preventing errors when accessing its properties.
            const downloadableImages = Object.entries(sceneImages)
                .map(([index, image]) => ({ index: parseInt(index, 10), image }))
                .filter((item): item is { index: number; image: GeneratedImage } => item.image !== null)
                .sort((a, b) => a.index - b.index);
    
            if (downloadableImages.length === 0) {
                onErrorChange("Không có ảnh nào để tải xuống.");
                return;
            }
    
            for (const { index, image } of downloadableImages) {
                if (!image || !image.previewUrl || !image.file) continue;
    
                try {
                    const response = await fetch(image.previewUrl);
                    const blob = await response.blob();
                    
                    let suggestedName: string;
                    const sceneText = scenes[index];
    
                    if (masterImageSavePreset === 'byNumber') {
                        const extension = image.file.type.split('/')[1] || 'png';
                        suggestedName = `${index + 1}.${extension}`;
                    } else { // 'byProject'
                        const sceneName = getSceneName(sceneText, index);
                        suggestedName = `${sanitizeFilename(projectName)}-Canh-${index + 1}-${sanitizeFilename(sceneName)}.png`;
                    }
                    
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = suggestedName;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    
                    // Add a small delay to avoid browser blocking multiple downloads
                    await new Promise(resolve => setTimeout(resolve, 300));
                } catch (err) {
                    console.error(`Error downloading image for scene ${index + 1}:`, err);
                    onErrorChange(`Lỗi khi tải ảnh cho Cảnh ${index + 1}.`);
                    break; // Stop the process if one fails
                }
            }
        };

        return (
            <div className="mt-8 pt-8 border-t border-[var(--border-primary)]">
                <div className="flex justify-between items-center mb-4">
                    <div className="font-bold text-red-600 dark:text-red-500 text-lg leading-tight">
                        PHẦN THÂN<br/>KỊCH BẢN
                    </div>
                    <div className="flex items-center gap-2">
                         {automationState.isRunning && (
                             <span className="text-sm text-[var(--text-secondary)]">{automationState.message}</span>
                         )}
                        <button
                            onClick={onAutomateAll}
                            disabled={automationState.isRunning}
                            className="flex items-center gap-2 px-3 py-2 text-sm font-semibold bg-[var(--background-tertiary)] text-[var(--text-accent)] rounded-lg hover:bg-[var(--background-interactive)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {automationState.isRunning ? <SpinnerIcon /> : <CheckIcon className="h-4 w-4" />}
                            {automationState.isRunning ? 'Đang xử lý...' : <span className="text-center leading-tight">Tự động hóa<br />toàn bộ</span>}
                        </button>
                        <button
                            onClick={handleDownloadAll}
                            disabled={Object.values(sceneImages).every(img => img === null)}
                            className="flex items-center gap-2 px-3 py-2 text-sm font-semibold bg-[var(--background-tertiary)] text-[var(--text-accent)] rounded-lg hover:bg-[var(--background-interactive)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Tải xuống tất cả ảnh đã được tạo"
                        >
                            <DownloadIcon />
                            <span className="text-center leading-tight">Tải tất cả<br/>ảnh</span>
                        </button>
                        <button
                            onClick={handleExportPrompts}
                            disabled={scenes.length === 0}
                            className="flex items-center gap-2 px-3 py-2 text-sm font-semibold bg-[var(--background-tertiary)] text-[var(--text-accent)] rounded-lg hover:bg-[var(--background-interactive)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <DocumentTextIcon />
                            <span className="text-center leading-tight">Xuất prompt<br/>các cảnh</span>
                        </button>
                    </div>
                </div>
                 {automationState.status === 'error' && (
                    <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-4 rounded-md" role="alert">
                      <p className="font-bold">Lỗi tự động hóa</p>
                      <p>{automationState.message}</p>
                    </div>
                  )}
                  {automationState.status === 'completed' && (
                    <div className="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 mb-4 rounded-md" role="alert">
                      <p className="font-bold">Hoàn tất!</p>
                      <p>{automationState.message}</p>
                    </div>
                  )}
                <div className="space-y-6">
                    {scenes.map((sceneText, index) => (
                        <SceneCard
                            key={index}
                            sceneIndex={index}
                            sceneText={sceneText}
                            characters={characters}
                            generatedImage={sceneImages[index] || null}
                            isGenerating={generatingSceneIndex === index}
                            onGenerate={onGenerateSceneImage}
                            onError={onErrorChange}
                            onOpenEditModal={onOpenEditModalForScene}
                            onPreview={onPreview}
                            projectName={projectName}
                            onSceneUpdate={handleSceneUpdate}
                            veo3Prompt={veo3Prompts[index] || null}
                            isGeneratingVeo3={isGeneratingVeo3ForScene === index}
                            onGenerateVeo3={onGenerateVeo3}
                            onOpenVeo3Modal={onOpenVeo3Modal}
                            aspectRatio={masterAspectRatio}
                            allScenesText={scenes}
                            sceneImages={sceneImages}
                            masterImageSavePreset={masterImageSavePreset}
                        />
                    ))}
                </div>
            </div>
        );
    };

    return (
        <div>
            <IntroRenderer 
                content={introPart}
                characters={characters}
                editedPrompts={editedPrompts}
                setEditedPrompts={setEditedPrompts}
                onRequestCharacterGenerate={onRequestCharacterGenerate}
                generatingCharacterIds={generatingCharacterIds}
                masterAspectRatio={masterAspectRatio}
            />
            <ScenesRenderer content={scenesPart} />
        </div>
    );
};

interface ScenarioMasterPanelProps {
    userInput: string;
    onUserInputCange: (value: string) => void;
    generatedScript: string;
    onGeneratedScriptChange: (script: string) => void;
    isLoading: boolean;
    onIsLoadingChange: (loading: boolean) => void;
    error: string | null;
    onErrorChange: (error: string | null) => void;
    characters: CharacterSlot[];
    onGenerateCharacter: (characterId: number, prompt: string, aspectRatio: string) => void;
    generatingCharacterIds: number[];
    sceneImages: Record<number, GeneratedImage | null>;
    generatingSceneIndex: number | null;
    onGenerateSceneImage: (sceneIndex: number, prompt: string, characterRefs: CharacterSlot[], aspectRatio: string, contextImageFile: File | null) => void;
    onGenerateSceneImageAutomated: (sceneIndex: number, prompt: string, characterRefs: CharacterSlot[], aspectRatio: string, contextImageFile: File | null) => Promise<GeneratedImage | null>;
    onOpenEditModalForScene: (file: File, index: number, characterReferences: CharacterSlot[]) => void;
    onPreview: (url: string) => void;
    projectName: string;
    onProjectNameChange: (name: string) => void;
    onNewProject: () => void;
    veo3Prompts: Record<number, string>;
    onVeo3PromptsChange: (update: React.SetStateAction<Record<number, string>>) => void;
    // Master Script Presets
    masterAspectRatio: string;
    onMasterAspectRatioChange: (value: string) => void;
    masterDialogue: 'yes' | 'no';
    onMasterDialogueChange: (value: 'yes' | 'no') => void;
    masterDialogueLanguage: 'vietnamese' | 'english';
    onMasterDialogueLanguageChange: (value: 'vietnamese' | 'english') => void;
    masterDurationPreset: string;
    onMasterDurationPresetChange: (value: string) => void;
    masterCustomDuration: string;
    onMasterCustomDurationChange: (value: string) => void;
    masterMoodPreset: string;
    onMasterMoodPresetChange: (value: string) => void;
    masterCustomMood: string;
    onMasterCustomMoodChange: (value: string) => void;
    masterStylePreset: string;
    onMasterStylePresetChange: (value: string) => void;
    masterImageSavePreset: 'byProject' | 'byNumber';
    onMasterImageSavePresetChange: (value: 'byProject' | 'byNumber') => void;
    masterAutomationPreset: 'withVeo' | 'noVeo';
    onMasterAutomationPresetChange: (value: 'withVeo' | 'noVeo') => void;
    // Viral Video Props
    viralVideo: { file: File, previewUrl: string } | null;
    viralVideoAnalyzed: boolean;
    viralContentStrategy: string;
    onViralContentStrategyChange: (strategy: string) => void;
    viralTimingStrategy: string;
    onViralTimingStrategyChange: (strategy: string) => void;
}

interface PresetItemProps {
    label: string;
    children: React.ReactNode;
}
const PresetItem: React.FC<PresetItemProps> = ({ label, children }) => (
    <div>
        <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">{label}</label>
        {children}
    </div>
);

const ViralStrategySection: React.FC<{
    viralVideoAnalyzed: boolean;
    contentStrategy: string;
    onContentStrategyChange: (strategy: string) => void;
    timingStrategy: string;
    onTimingStrategyChange: (strategy: string) => void;
}> = ({ viralVideoAnalyzed, contentStrategy, onContentStrategyChange, timingStrategy, onTimingStrategyChange }) => {
    if (!viralVideoAnalyzed) {
        return null;
    }

    const contentOptions = [
        { value: '100%', label: 'Giống 100% video viral' },
        { value: '50%', label: 'Giống 50% video viral' },
    ];
    
    const timingOptions = [
        { value: '8s', label: 'Cảnh 8s' },
        { value: 'transitions', label: 'Chuyển cảnh theo video viral' },
    ];

    return (
        <div className="mt-4 p-4 border-t-2 border-dashed border-[var(--border-primary)]">
             <h3 className="text-md font-semibold text-[var(--text-accent)] mb-3">Tùy chọn kịch bản theo Video Viral</h3>
             <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                <div>
                    <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-2">Nội dung kịch bản</h4>
                    <div className="flex flex-col gap-2">
                        {contentOptions.map(opt => (
                            <label key={opt.value} className="flex items-center gap-2 text-sm text-[var(--text-primary)] cursor-pointer">
                                <input
                                    type="radio"
                                    name="viral-content-strategy"
                                    value={opt.value}
                                    checked={contentStrategy === opt.value}
                                    onChange={(e) => onContentStrategyChange(e.target.value)}
                                    className="form-radio h-4 w-4 text-[var(--accent-primary)] bg-[var(--background-tertiary)] border-[var(--border-primary)] focus:ring-[var(--accent-primary)]"
                                />
                                {opt.label}
                            </label>
                        ))}
                    </div>
                </div>
                 <div>
                    <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-2">Độ dài cảnh</h4>
                    <div className="flex flex-col gap-2">
                         {timingOptions.map(opt => (
                            <label key={opt.value} className="flex items-center gap-2 text-sm text-[var(--text-primary)] cursor-pointer">
                                <input
                                    type="radio"
                                    name="viral-timing-strategy"
                                    value={opt.value}
                                    checked={timingStrategy === opt.value}
                                    onChange={(e) => onTimingStrategyChange(e.target.value)}
                                    className="form-radio h-4 w-4 text-[var(--accent-primary)] bg-[var(--background-tertiary)] border-[var(--border-primary)] focus:ring-[var(--accent-primary)]"
                                />
                                {opt.label}
                            </label>
                        ))}
                    </div>
                </div>
             </div>
        </div>
    );
};


export const ScenarioMasterPanel: React.FC<ScenarioMasterPanelProps> = ({
    userInput,
    onUserInputCange,
    generatedScript,
    onGeneratedScriptChange,
    isLoading,
    onIsLoadingChange,
    error,
    onErrorChange,
    characters,
    onGenerateCharacter,
    generatingCharacterIds,
    sceneImages,
    generatingSceneIndex,
    onGenerateSceneImage,
    onGenerateSceneImageAutomated,
    onOpenEditModalForScene,
    onPreview,
    projectName,
    onProjectNameChange,
    onNewProject,
    veo3Prompts,
    onVeo3PromptsChange,
    // Master Script Presets
    masterAspectRatio,
    onMasterAspectRatioChange,
    masterDialogue,
    onMasterDialogueChange,
    masterDialogueLanguage,
    onMasterDialogueLanguageChange,
    masterDurationPreset,
    onMasterDurationPresetChange,
    masterCustomDuration,
    onMasterCustomDurationChange,
    masterMoodPreset,
    onMasterMoodPresetChange,
    masterCustomMood,
    onMasterCustomMoodChange,
    masterStylePreset,
    onMasterStylePresetChange,
    masterImageSavePreset,
    onMasterImageSavePresetChange,
    masterAutomationPreset,
    onMasterAutomationPresetChange,
    // Viral Video Props
    viralVideo,
    viralVideoAnalyzed,
    viralContentStrategy,
    onViralContentStrategyChange,
    viralTimingStrategy,
    onViralTimingStrategyChange,
}) => {
    const [confirmationRequest, setConfirmationRequest] = useState<{
        message: string;
        onConfirm: () => void;
    } | null>(null);

    // State for Veo3 prompt generation modal
    const [isVeo3ModalOpen, setIsVeo3ModalOpen] = useState(false);
    const [activeVeo3SceneIndex, setActiveVeo3SceneIndex] = useState<number | null>(null);
    const [veo3PromptContent, setVeo3PromptContent] = useState('');
    const [editVeo3Request, setEditVeo3Request] = useState('');
    const [isGeneratingVeo3ForScene, setIsGeneratingVeo3ForScene] = useState<number | null>(null);
    const [isRewritingVeo3, setIsRewritingVeo3] = useState(false);
    const [veo3Error, setVeo3Error] = useState<string | null>(null);
    const [veo3Copied, setVeo3Copied] = useState(false);
    
    // State for Automation
    const [automationState, setAutomationState] = useState<{
        isRunning: boolean;
        progress: number;
        total: number;
        status: 'idle' | 'running' | 'completed' | 'error';
        message: string;
    }>({ isRunning: false, progress: 0, total: 0, status: 'idle', message: '' });

    // State for Custom Dropdowns
    const [isStyleDropdownOpen, setIsStyleDropdownOpen] = useState(false);
    type StyleInfo = typeof VIDEO_STYLES[0];
    const [hoveredStyle, setHoveredStyle] = useState<StyleInfo | null>(null);
    const styleDropdownRef = useRef<HTMLDivElement>(null);

    const [isImageSaveDropdownOpen, setIsImageSaveDropdownOpen] = useState(false);
    type ImageSaveInfo = typeof IMAGE_SAVE_PRESETS[0];
    const [hoveredImageSavePreset, setHoveredImageSavePreset] = useState<ImageSaveInfo | null>(null);
    const imageSaveDropdownRef = useRef<HTMLDivElement>(null);

    const [isAutomationDropdownOpen, setIsAutomationDropdownOpen] = useState(false);
    type AutomationInfo = typeof AUTOMATION_PRESETS[0];
    const [hoveredAutomationPreset, setHoveredAutomationPreset] = useState<AutomationInfo | null>(null);
    const automationDropdownRef = useRef<HTMLDivElement>(null);

    const visibleCharacters = characters.filter(c => c.file);

    // Close dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (styleDropdownRef.current && !styleDropdownRef.current.contains(event.target as Node)) {
                setIsStyleDropdownOpen(false);
            }
            if (imageSaveDropdownRef.current && !imageSaveDropdownRef.current.contains(event.target as Node)) {
                setIsImageSaveDropdownOpen(false);
            }
            if (automationDropdownRef.current && !automationDropdownRef.current.contains(event.target as Node)) {
                setIsAutomationDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [styleDropdownRef, imageSaveDropdownRef, automationDropdownRef]);


    const handleGenerate = useCallback(async () => {
        if (!userInput.trim() && !viralVideo) {
            onErrorChange('Vui lòng nhập ý tưởng kịch bản hoặc tải lên video viral.');
            return;
        }

        let finalDurationInSeconds = 0;
        if (masterDurationPreset === 'custom') {
            finalDurationInSeconds = parseInt(masterCustomDuration, 10);
            if (isNaN(finalDurationInSeconds) || finalDurationInSeconds <= 0) {
                onErrorChange('Vui lòng nhập một số giây hợp lệ cho độ dài tùy chỉnh.');
                return;
            }
        } else {
            const timeValue = parseFloat(masterDurationPreset);
            if (masterDurationPreset.includes('m')) {
                finalDurationInSeconds = timeValue * 60;
            } else {
                finalDurationInSeconds = timeValue;
            }
        }
        
        const finalMood = masterMoodPreset === 'custom' ? masterCustomMood : masterMoodPreset;
        if (!finalMood.trim()){
             onErrorChange('Vui lòng chọn hoặc nhập mood cho kịch bản.');
            return;
        }
        
        const styleObject = VIDEO_STYLES.find(s => s.value === masterStylePreset);
        if(!styleObject) {
            onErrorChange('Vui lòng chọn một phong cách hợp lệ.');
            return;
        }

        onIsLoadingChange(true);
        onErrorChange(null);
        onGeneratedScriptChange('');
        try {
            const characterImages = characters.filter(c => c.file);
            const script = await generateMasterScript(userInput, characterImages, {
                aspectRatio: masterAspectRatio,
                dialogue: masterDialogue,
                dialogueLanguage: masterDialogueLanguage,
                duration: finalDurationInSeconds,
                mood: finalMood,
                style: styleObject,
                viralVideoFile: viralVideoAnalyzed ? viralVideo?.file ?? null : null,
                viralContentStrategy: viralVideoAnalyzed ? viralContentStrategy : null,
                viralTimingStrategy: viralVideoAnalyzed ? viralTimingStrategy : null,
            });
            onGeneratedScriptChange(script);
        } catch (e) {
            const message = e instanceof Error ? e.message : 'Đã xảy ra lỗi không xác định khi tạo kịch bản.';
            onErrorChange(message);
        } finally {
            onIsLoadingChange(false);
        }
    }, [
        userInput, characters, onGeneratedScriptChange, onIsLoadingChange, onErrorChange,
        masterAspectRatio, masterDialogue, masterDialogueLanguage, masterDurationPreset, masterCustomDuration,
        masterMoodPreset, masterCustomMood, masterStylePreset, viralVideo, viralVideoAnalyzed, 
        viralContentStrategy, viralTimingStrategy
    ]);
    
    const handleRequestCharacterGenerate = (characterId: number, prompt: string, aspectRatio: string) => {
        const character = characters.find(c => c.id === characterId);
        const message = character?.file 
            ? `Nhân vật ${characterId} đã có ảnh. Bạn có chắc muốn tạo lại với tỷ lệ ${aspectRatio}? Thao tác này sẽ ghi đè ảnh cũ.`
            : `Bạn có chắc muốn tạo ảnh cho Nhân vật ${characterId} với tỷ lệ ${aspectRatio}?`;

        setConfirmationRequest({
            message,
            onConfirm: () => onGenerateCharacter(characterId, prompt, aspectRatio)
        });
    };

    const handleGenerateVeo3 = useCallback(async (
        sceneIndex: number,
        sceneScript: string,
        sceneImage: GeneratedImage,
        characterRefs: CharacterSlot[],
        aspectRatio: string
    ) => {
        setIsGeneratingVeo3ForScene(sceneIndex);
        setVeo3Error(null);
        try {
            const prompt = await generateVeo3Prompt(sceneScript, sceneImage.file, characterRefs, aspectRatio);
            onVeo3PromptsChange(prevPrompts => ({ ...prevPrompts, [sceneIndex]: prompt }));
            return prompt; // Return for automation flow
        } catch (e) {
            const message = e instanceof Error ? e.message : `Đã xảy ra lỗi khi tạo prompt Veo3 cho cảnh ${sceneIndex + 1}.`;
            setVeo3Error(message);
            throw e; // Re-throw for automation handler
        } finally {
            setIsGeneratingVeo3ForScene(null);
        }
    }, [onVeo3PromptsChange]);

    const handleOpenVeo3Modal = (sceneIndex: number) => {
        setActiveVeo3SceneIndex(sceneIndex);
        setVeo3PromptContent(veo3Prompts[sceneIndex] || '');
        setVeo3Error(null);
        setEditVeo3Request('');
        setIsVeo3ModalOpen(true);
    };

    const handleRewriteVeo3 = useCallback(async () => {
        if (activeVeo3SceneIndex === null || !editVeo3Request.trim()) return;

        const sceneIndex = activeVeo3SceneIndex;
        const originalPrompt = veo3Prompts[sceneIndex];
        const sceneImage = sceneImages[sceneIndex];
        const sceneText = generatedScript.split(/(?=Cảnh\s*\[?\s*\d+\s*\]?\s*:)/).filter(s => s.trim() !== '' && s.trim().startsWith('Cảnh'))[sceneIndex];
        const { characterIds } = parseSceneForImageGen(sceneText);
        const characterRefs = characterIds.map(id => characters.find(c => c.id === id)).filter((c): c is CharacterSlot => !!c);
        const aspectRatio = masterAspectRatio;

        if (!originalPrompt || !sceneImage || !sceneText) {
            setVeo3Error("Không tìm thấy đủ thông tin để viết lại prompt.");
            return;
        }
        
        setIsRewritingVeo3(true);
        setVeo3Error(null);

        try {
            const newPrompt = await rewriteVeo3Prompt(originalPrompt, editVeo3Request, sceneText, sceneImage.file, characterRefs, aspectRatio);
            setVeo3PromptContent(newPrompt);
            onVeo3PromptsChange(prev => ({ ...prev, [sceneIndex]: newPrompt }));
            setEditVeo3Request('');
        } catch (e) {
             const message = e instanceof Error ? e.message : 'Đã xảy ra lỗi không xác định khi viết lại prompt Veo3.';
            setVeo3Error(message);
        } finally {
            setIsRewritingVeo3(false);
        }
    }, [activeVeo3SceneIndex, editVeo3Request, veo3Prompts, sceneImages, generatedScript, characters, onVeo3PromptsChange, masterAspectRatio]);

    const handleCopyVeo3Prompt = () => {
        navigator.clipboard.writeText(veo3PromptContent);
        setVeo3Copied(true);
        setTimeout(() => setVeo3Copied(false), 2000);
    };
    
    const handleAutomateAllScenes = useCallback(async () => {
        onErrorChange(null);
        const scenes = generatedScript.split(/(?=Cảnh\s*\[?\s*\d+\s*\]?\s*:)/).filter(s => s.trim() !== '' && s.trim().startsWith('Cảnh'));
        if (scenes.length === 0) {
            onErrorChange("Không có cảnh nào trong kịch bản để tự động hóa.");
            return;
        }

        setAutomationState({ isRunning: true, progress: 0, total: scenes.length, status: 'running', message: `Chuẩn bị... (0/${scenes.length})` });
        
        let previousImage: GeneratedImage | null = null;

        try {
            for (let i = 0; i < scenes.length; i++) {
                const sceneText = scenes[i];
                const { prompt, characterIds } = parseSceneForImageGen(sceneText);
                const characterRefs = characterIds.map(id => characters.find(c => c.id === id)).filter((c): c is CharacterSlot => !!c);
                
                setAutomationState(prev => ({ ...prev, progress: i + 1, message: `Đang xử lý Cảnh ${i + 1}/${scenes.length}...` }));

                // Step 1: Generate Scene Image
                const missingCharacters = characterRefs.filter(c => !c.file);
                if (missingCharacters.length > 0) {
                    throw new Error(`Dừng lại ở Cảnh ${i + 1}: Thiếu ảnh cho Nhân vật ${missingCharacters.map(c => c.id).join(', ')}.`);
                }

                let contextFileToUse: File | null = null;
                if (i > 0) {
                    const currentContext = getSceneContextText(scenes[i]);
                    // `previousImage` is the image generated for scene i-1
                    if (currentContext.startsWith('như cảnh trước') && previousImage?.file) {
                        contextFileToUse = previousImage.file;
                    }
                }

                const newImage = await onGenerateSceneImageAutomated(i, prompt, characterRefs, masterAspectRatio, contextFileToUse);
                if (!newImage) {
                    throw new Error(`Không thể tạo ảnh cho Cảnh ${i + 1}.`);
                }
                previousImage = newImage;

                // Step 2: Generate Veo3 Prompt (optional)
                if (masterAutomationPreset === 'withVeo') {
                    await handleGenerateVeo3(i, sceneText, newImage, characterRefs, masterAspectRatio);
                }
            }
            
            setAutomationState(prev => ({ ...prev, status: 'completed', message: `Hoàn tất! Đã xử lý thành công ${scenes.length} cảnh.` }));
            setTimeout(() => setAutomationState(prev => (prev.status === 'completed' ? { ...prev, status: 'idle', message: '' } : prev)), 5000);

        } catch (e) {
            const message = e instanceof Error ? e.message : 'Đã xảy ra lỗi không xác định trong quá trình tự động hóa.';
            setAutomationState(prev => ({ ...prev, status: 'error', message }));
            onErrorChange(message); // Also show in the main error display
        } finally {
            setAutomationState(prev => ({ ...prev, isRunning: false }));
        }
    }, [generatedScript, characters, onGenerateSceneImageAutomated, handleGenerateVeo3, onErrorChange, masterAspectRatio, masterAutomationPreset]);


    return (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 h-full lg:items-start">
                {/* Left Column Wrapper */}
                <div className="lg:col-span-1 flex flex-col gap-8">
                    {/* Column 1: Controls */}
                    <div className="bg-[var(--background-secondary)] rounded-lg p-6 flex flex-col gap-6 shadow-lg border border-[var(--border-primary)]" style={{ boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)` }}>
                        <div className="flex flex-col gap-4">
                            <div>
                                <h2 className="text-xl font-semibold mb-3 text-[var(--text-accent)]">1. Cung cấp nội dung</h2>
                                <p className="text-sm text-[var(--text-secondary)] mb-3">
                                    Viết ý tưởng kịch bản của bạn, hoặc để trống nếu bạn muốn AI tạo kịch bản chỉ dựa trên video viral.
                                </p>
                                <textarea
                                    value={userInput}
                                    onChange={(e) => { onUserInputCange(e.target.value); }}
                                    placeholder="Mô tả chi tiết ý tưởng kịch bản của bạn vào đây..."
                                    className="w-full h-24 p-3 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]"
                                    rows={4}
                                />

                                <div className="grid grid-cols-2 gap-4 mt-4">
                                    <PresetItem label="Tỷ lệ"><select value={masterAspectRatio} onChange={e => onMasterAspectRatioChange(e.target.value)} className="w-full p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm"><option disabled>Chọn tỷ lệ</option>{ASPECT_RATIOS.map(r => <option key={r} value={r}>{r}</option>)}</select></PresetItem>
                                    <PresetItem label="Lời thoại"><select value={masterDialogue} onChange={e => onMasterDialogueChange(e.target.value as 'yes' | 'no')} className="w-full p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm"><option value="no">Không</option><option value="yes">Có</option></select></PresetItem>
                                    {masterDialogue === 'yes' && <PresetItem label="Ngôn ngữ thoại"><select value={masterDialogueLanguage} onChange={e => onMasterDialogueLanguageChange(e.target.value as 'vietnamese' | 'english')} className="w-full p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm"><option value="vietnamese">Tiếng Việt</option><option value="english">Tiếng Anh</option></select></PresetItem>}
                                    <PresetItem label="Độ dài">
                                        <div className="flex gap-1">
                                            <select value={masterDurationPreset} onChange={e => onMasterDurationPresetChange(e.target.value)} className="w-full p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm"><option value="15s">15 giây</option><option value="30s">30 giây</option><option value="1m">1 phút</option><option value="1.5m">1 phút 30</option><option value="2m">2 phút</option><option value="3m">3 phút</option><option value="custom">Tùy chỉnh</option></select>
                                            {masterDurationPreset === 'custom' && <input type="number" value={masterCustomDuration} onChange={e => onMasterCustomDurationChange(e.target.value)} placeholder="giây" className="w-20 p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm" />}
                                        </div>
                                    </PresetItem>
                                    <PresetItem label="Mood">
                                        <div className="flex gap-1">
                                            <select value={masterMoodPreset} onChange={e => onMasterMoodPresetChange(e.target.value)} className="w-full p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm"><option>Hài hước</option><option>Vui vẻ</option><option>Buồn</option><option>Lãng mạn</option><option value="custom">Tùy chỉnh</option></select>
                                            {masterMoodPreset === 'custom' && <input type="text" value={masterCustomMood} onChange={e => onMasterCustomMoodChange(e.target.value)} placeholder="Mood" className="w-24 p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm" />}
                                        </div>
                                    </PresetItem>
                                    <div className="col-span-2">
                                        <PresetItem label="Phong cách (Style)">
                                            <div className="relative" ref={styleDropdownRef}>
                                                <button 
                                                    onClick={() => setIsStyleDropdownOpen(!isStyleDropdownOpen)}
                                                    className="w-full flex justify-between items-center p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm"
                                                >
                                                    <span>{VIDEO_STYLES.find(s => s.value === masterStylePreset)?.label || 'Chọn phong cách'}</span>
                                                    <ChevronDownIcon className={`h-4 w-4 text-[var(--text-secondary)] transition-transform ${isStyleDropdownOpen ? 'rotate-180' : ''}`} />
                                                </button>
                                                
                                                {isStyleDropdownOpen && (
                                                    <div 
                                                        className="absolute z-20 w-full bottom-full mb-1 bg-[var(--background-secondary)] rounded-md shadow-lg max-h-60 overflow-y-auto border border-[var(--border-primary)]"
                                                        onMouseLeave={() => setHoveredStyle(null)}
                                                    >
                                                        {VIDEO_STYLES.map(style => (
                                                            <div
                                                                key={style.value}
                                                                onMouseEnter={() => setHoveredStyle(style)}
                                                                onClick={() => {
                                                                    onMasterStylePresetChange(style.value);
                                                                    setIsStyleDropdownOpen(false);
                                                                }}
                                                                className={`px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--text-on-accent)] cursor-pointer transition-colors ${masterStylePreset === style.value ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : ''}`}
                                                            >
                                                                {style.label}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                {isStyleDropdownOpen && hoveredStyle && (
                                                    <div className="absolute z-30 left-full bottom-0 ml-2 w-80 bg-[var(--background-secondary)] p-4 rounded-lg shadow-xl border border-[var(--border-primary)]" style={{pointerEvents: 'none'}}>
                                                        <h4 className="font-bold text-md text-[var(--text-accent)] mb-2">{hoveredStyle.label}</h4>
                                                        <div className="text-sm space-y-2">
                                                            <p><strong className="font-semibold text-[var(--text-primary)]">Mô tả:</strong> <span className="text-[var(--text-secondary)]">{hoveredStyle.description}</span></p>
                                                            <p><strong className="font-semibold text-[var(--text-primary)]">Đặc trưng:</strong> <span className="text-[var(--text-secondary)]">{hoveredStyle.characteristics}</span></p>
                                                            <p><strong className="font-semibold text-[var(--text-primary)]">Ứng dụng:</strong> <span className="text-[var(--text-secondary)]">{hoveredStyle.applications}</span></p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </PresetItem>
                                    </div>
                                    <div className="col-span-2">
                                        <PresetItem label="Lưu hình ảnh">
                                            <div className="relative" ref={imageSaveDropdownRef}>
                                                <button onClick={() => setIsImageSaveDropdownOpen(!isImageSaveDropdownOpen)} className="w-full flex justify-between items-center p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm">
                                                    <span>{IMAGE_SAVE_PRESETS.find(p => p.value === masterImageSavePreset)?.label}</span>
                                                    <ChevronDownIcon className={`h-4 w-4 text-[var(--text-secondary)] transition-transform ${isImageSaveDropdownOpen ? 'rotate-180' : ''}`} />
                                                </button>
                                                {isImageSaveDropdownOpen && (
                                                    <div className="absolute z-20 w-full bottom-full mb-1 bg-[var(--background-secondary)] rounded-md shadow-lg overflow-y-auto border border-[var(--border-primary)]" onMouseLeave={() => setHoveredImageSavePreset(null)}>
                                                        {IMAGE_SAVE_PRESETS.map(preset => (
                                                            <div key={preset.value} onMouseEnter={() => setHoveredImageSavePreset(preset)} onClick={() => { onMasterImageSavePresetChange(preset.value as 'byProject' | 'byNumber'); setIsImageSaveDropdownOpen(false); }} className={`px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--text-on-accent)] cursor-pointer transition-colors ${masterImageSavePreset === preset.value ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : ''}`}>
                                                                {preset.label}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                                {isImageSaveDropdownOpen && hoveredImageSavePreset && (
                                                    <div className="absolute z-30 left-full bottom-0 ml-2 w-80 bg-[var(--background-secondary)] p-4 rounded-lg shadow-xl border border-[var(--border-primary)]" style={{pointerEvents: 'none'}}>
                                                        <h4 className="font-bold text-md text-[var(--text-accent)] mb-2">{hoveredImageSavePreset.label}</h4>
                                                        <p className="text-sm"><strong className="font-semibold text-[var(--text-primary)]">Mô tả:</strong> <span className="text-[var(--text-secondary)]">{hoveredImageSavePreset.description}</span></p>
                                                    </div>
                                                )}
                                            </div>
                                        </PresetItem>
                                    </div>
                                    <div className="col-span-2">
                                        <PresetItem label="Tùy chọn tự động hóa">
                                             <div className="relative" ref={automationDropdownRef}>
                                                <button onClick={() => setIsAutomationDropdownOpen(!isAutomationDropdownOpen)} className="w-full flex justify-between items-center p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] text-sm">
                                                    <span>{AUTOMATION_PRESETS.find(p => p.value === masterAutomationPreset)?.label}</span>
                                                    <ChevronDownIcon className={`h-4 w-4 text-[var(--text-secondary)] transition-transform ${isAutomationDropdownOpen ? 'rotate-180' : ''}`} />
                                                </button>
                                                {isAutomationDropdownOpen && (
                                                    <div className="absolute z-20 w-full bottom-full mb-1 bg-[var(--background-secondary)] rounded-md shadow-lg overflow-y-auto border border-[var(--border-primary)]" onMouseLeave={() => setHoveredAutomationPreset(null)}>
                                                        {AUTOMATION_PRESETS.map(preset => (
                                                            <div key={preset.value} onMouseEnter={() => setHoveredAutomationPreset(preset)} onClick={() => { onMasterAutomationPresetChange(preset.value as 'withVeo' | 'noVeo'); setIsAutomationDropdownOpen(false); }} className={`px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--text-on-accent)] cursor-pointer transition-colors ${masterAutomationPreset === preset.value ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : ''}`}>
                                                                {preset.label}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                                {isAutomationDropdownOpen && hoveredAutomationPreset && (
                                                    <div className="absolute z-30 left-full bottom-0 ml-2 w-80 bg-[var(--background-secondary)] p-4 rounded-lg shadow-xl border border-[var(--border-primary)]" style={{pointerEvents: 'none'}}>
                                                        <h4 className="font-bold text-md text-[var(--text-accent)] mb-2">{hoveredAutomationPreset.label}</h4>
                                                        <p className="text-sm"><strong className="font-semibold text-[var(--text-primary)]">Mô tả:</strong> <span className="text-[var(--text-secondary)]">{hoveredAutomationPreset.description}</span></p>
                                                    </div>
                                                )}
                                            </div>
                                        </PresetItem>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="mt-auto">
                            <ViralStrategySection
                                viralVideoAnalyzed={viralVideoAnalyzed}
                                contentStrategy={viralContentStrategy}
                                onContentStrategyChange={onViralContentStrategyChange}
                                timingStrategy={viralTimingStrategy}
                                onTimingStrategyChange={onViralTimingStrategyChange}
                            />
                            <button onClick={handleGenerate} disabled={isLoading} className="w-full bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] text-white font-bold py-3 px-4 rounded-lg hover:from-[var(--cta-gradient-from-hover)] hover:to-[var(--cta-gradient-to-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 mt-4">
                                {isLoading && <SpinnerIcon />} {isLoading ? 'Đang tạo kịch bản...' : 'Tạo kịch bản Master'}
                            </button>
                        </div>
                    </div>

                    {visibleCharacters.length > 0 && (
                        <div className="bg-[var(--background-secondary)] rounded-lg p-6 shadow-lg border border-[var(--border-primary)]" style={{ boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)` }}>
                            <h2 className="text-xl font-semibold mb-4 text-[var(--text-accent)]">Hình ảnh nhân vật</h2>
                            <div className="flex flex-col gap-6">
                                {visibleCharacters.map(character => (
                                    <div key={character.id} className="flex flex-col gap-3">
                                        <div className={`relative group w-full bg-[var(--background-tertiary)] rounded-md overflow-hidden border-2 border-[var(--border-primary)] ${getAspectRatioClass(masterAspectRatio)}`}>
                                            <img src={character.previewUrl!} alt={`Nhân vật ${character.id}`} className="w-full h-full object-cover" />
                                             <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-60 transition-all duration-300 flex items-center justify-center gap-2">
                                                <button
                                                    onClick={() => onPreview(character.previewUrl!)}
                                                    className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 hover:bg-black/60"
                                                    aria-label="Xem trước"
                                                >
                                                    <ViewIcon />
                                                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Xem trước</span>
                                                </button>
                                                <a
                                                    href={character.previewUrl!}
                                                    download={`nhan-vat-${character.id}-${sanitizeFilename(parseCharacterTitle(generatedScript, character.id))}.png`}
                                                    className="relative group/btn p-2 bg-black/40 backdrop-blur-sm rounded-full text-white scale-0 group-hover:scale-100 transition-transform duration-200 delay-75 hover:bg-black/60"
                                                    aria-label="Tải xuống"
                                                >
                                                    <DownloadIcon />
                                                    <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 bg-black text-white text-xs rounded-md opacity-0 group-hover/btn:opacity-100 transition-opacity pointer-events-none z-10">Tải xuống</span>
                                                </a>
                                            </div>
                                        </div>
                                        <p className="text-center font-semibold text-sm text-[var(--text-primary)]">
                                            {parseCharacterTitle(generatedScript, character.id)}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Column 2: Results */}
                <div className="bg-[var(--background-secondary)] rounded-lg p-6 flex flex-col shadow-lg h-full lg:col-span-2 border border-[var(--border-primary)] relative" style={{ boxShadow: `0 4px 6px -1px var(--shadow-color), 0 2px 4px -2px var(--shadow-color)` }}>
                    <div className="flex justify-between items-center mb-4 gap-4">
                        <h2 className="text-xl font-semibold text-[var(--text-accent)] flex-shrink-0">2. Kịch bản chi tiết</h2>
                        <div className="flex items-center gap-2 ml-auto">
                            <label htmlFor="project-name" className="text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">Tên dự án:</label>
                            <input type="text" id="project-name" value={projectName} onChange={(e) => onProjectNameChange(e.target.value)} className="w-52 p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]" placeholder="Nhập tên dự án" />
                            <button onClick={onNewProject} title="Tạo dự án mới" className="flex items-center gap-2 px-3 py-2 bg-[var(--background-interactive)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--background-interactive-hover)] transition-colors font-semibold text-sm whitespace-nowrap">
                                <PlusIcon /> Tạo dự án mới
                            </button>
                        </div>
                    </div>
                    <div className="flex-grow bg-[var(--background-primary)] rounded-lg p-4 overflow-y-auto">
                        {isLoading && (<div className="flex flex-col items-center justify-center h-full text-[var(--text-secondary)]"><SpinnerIcon /><p className="mt-4 text-lg">AI đang phân tích và sáng tạo...</p></div>)}
                        {error && !isLoading && (<div className="flex items-center justify-center h-full bg-[var(--danger-background)] rounded-lg p-4 text-[var(--danger-text)] text-center"><p>{error}</p></div>)}
                        {!isLoading && !error && !generatedScript && (<div className="flex flex-col items-center justify-center h-full text-[var(--text-secondary)] text-center"><DocumentTextIcon /><p className="mt-4 text-lg">Kịch bản chi tiết sẽ được hiển thị ở đây.</p></div>)}
                        {generatedScript && (
                            <ScriptRenderer 
                                script={generatedScript}
                                characters={characters}
                                onRequestCharacterGenerate={handleRequestCharacterGenerate}
                                generatingCharacterIds={generatingCharacterIds}
                                onGeneratedScriptChange={onGeneratedScriptChange}
                                sceneImages={sceneImages}
                                generatingSceneIndex={generatingSceneIndex}
                                onGenerateSceneImage={(sceneIndex, prompt, characterRefs, aspectRatio, contextImageFile) => {
                                    setConfirmationRequest({
                                        message: `Bạn có chắc muốn tạo ảnh cho Cảnh ${sceneIndex + 1} với tỷ lệ ${aspectRatio}?`,
                                        onConfirm: () => onGenerateSceneImage(sceneIndex, prompt, characterRefs, aspectRatio, contextImageFile)
                                    });
                                }}
                                onErrorChange={onErrorChange}
                                onOpenEditModalForScene={onOpenEditModalForScene}
                                onPreview={onPreview}
                                projectName={projectName}
                                veo3Prompts={veo3Prompts}
                                isGeneratingVeo3ForScene={isGeneratingVeo3ForScene}
                                onGenerateVeo3={handleGenerateVeo3}
                                onOpenVeo3Modal={handleOpenVeo3Modal}
                                onAutomateAll={handleAutomateAllScenes}
                                automationState={automationState}
                                masterAspectRatio={masterAspectRatio}
                                masterImageSavePreset={masterImageSavePreset}
                            />
                        )}
                    </div>
                </div>
            </div>
            
            {confirmationRequest && (
                <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4" onClick={() => setConfirmationRequest(null)}>
                    <div className="bg-[var(--background-secondary)] rounded-lg shadow-2xl p-6 w-full max-w-sm flex flex-col gap-4"  onClick={(e) => e.stopPropagation()}>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Xác nhận tạo ảnh</h3>
                        <p className="text-[var(--text-secondary)] text-sm">{confirmationRequest.message}</p>
                        <div className="flex justify-end items-center gap-3 pt-4 border-t border-[var(--border-primary)]">
                            <button onClick={() => setConfirmationRequest(null)} className="px-4 py-2 bg-[var(--background-interactive)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--background-interactive-hover)] transition-colors">Hủy</button>
                            <button onClick={() => { confirmationRequest.onConfirm(); setConfirmationRequest(null); }} className="px-4 py-2 bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-bold rounded-lg hover:bg-[var(--accent-primary-hover)] transition-colors">Xác nhận & Tạo</button>
                        </div>
                    </div>
                </div>
            )}
            {isVeo3ModalOpen && (
                 <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4" onClick={() => setIsVeo3ModalOpen(false)}>
                    <div className="bg-[var(--background-secondary)] rounded-lg shadow-2xl p-6 w-full max-w-3xl flex flex-col gap-4 max-h-[90vh]"  onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-between items-center"><h2 className="text-2xl font-bold text-[var(--text-accent)]">Prompt Veo3</h2><button onClick={() => setIsVeo3ModalOpen(false)} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"><XCircleIcon /></button></div>
                        <div className="flex-grow bg-[var(--background-primary)] rounded-lg p-4 overflow-y-auto">
                           {(isGeneratingVeo3ForScene !== null || isRewritingVeo3) && (<div className="flex flex-col items-center justify-center h-full text-[var(--text-secondary)]"><SpinnerIcon /><p className="mt-4 text-lg">{isRewritingVeo3 ? 'AI đang viết lại prompt...' : 'AI đang tạo prompt Veo3...'}</p></div>)}
                            {veo3Error && !isRewritingVeo3 && (<div className="flex items-center justify-center h-full bg-[var(--danger-background)] rounded-lg p-4 text-[var(--danger-text)] text-center"><p>{veo3Error}</p></div>)}
                            {veo3PromptContent && !isGeneratingVeo3ForScene && !isRewritingVeo3 && (<pre className="whitespace-pre-wrap text-sm text-[var(--text-primary)] font-mono">{veo3PromptContent}</pre>)}
                        </div>
                        <div className="flex flex-col gap-3 pt-4 border-t border-[var(--border-primary)]">
                            <label className="text-sm font-semibold text-[var(--text-primary)]">Chỉnh sửa prompt:</label>
                             <textarea value={editVeo3Request} onChange={(e) => setEditVeo3Request(e.target.value)} placeholder="Nhập các thay đổi bạn muốn, ví dụ: thay đổi góc quay thành cận cảnh, làm cho nhân vật trông vui hơn..." className="w-full p-2 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]" rows={3} disabled={isRewritingVeo3} />
                            {veo3Error && isRewritingVeo3 && (<p className="text-sm text-[var(--danger-text)]">{veo3Error}</p>)}
                        </div>
                         <div className="flex justify-end items-center gap-3 pt-2">
                            <button onClick={handleRewriteVeo3} disabled={!veo3PromptContent || isRewritingVeo3 || !editVeo3Request.trim()} className="px-4 py-2 bg-[var(--background-tertiary)] text-[var(--text-accent)] font-semibold border border-[var(--border-primary)] rounded-lg hover:bg-[var(--background-interactive)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2">
                                {isRewritingVeo3 ? <SpinnerIcon /> : <EditIcon className="h-5 w-5" />} {isRewritingVeo3 ? 'Đang viết lại...' : 'Viết lại Prompt'}
                            </button>
                            <button onClick={handleCopyVeo3Prompt} disabled={!veo3PromptContent || veo3Copied} className="px-4 py-2 bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-bold rounded-lg hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 transition-colors flex items-center gap-2">
                                <SmallClipboardIcon /> {veo3Copied ? 'Đã sao chép!' : 'Sao chép'}
                            </button>
                            <button onClick={() => setIsVeo3ModalOpen(false)} className="px-4 py-2 bg-[var(--background-interactive)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--background-interactive-hover)] transition-colors">Đóng</button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};