
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { ResultsPanel } from './components/ResultsPanel';
import { ImageLibraryPanel } from './components/ImageLibraryPanel';
import type { CharacterSlot, ContextSlot, GeneratedImage } from './types';
import { generateImages, generateContextImage, generateCharacterImage, editImage, generateSceneImage, setApiKeys, analyzeVideoForPresets } from './services/geminiService';
import { SpinnerIcon } from './components/icons/SpinnerIcon';
import { useHistoryState } from './hooks/useHistoryState';
import { UndoIcon } from './components/icons/UndoIcon';
import { RedoIcon } from './components/icons/RedoIcon';
import { SunIcon } from './components/icons/SunIcon';
import { MoonIcon } from './components/icons/MoonIcon';
import { PhotoIcon } from './components/icons/PhotoIcon';
import { DocumentTextIcon } from './components/icons/DocumentTextIcon';
import { ScenarioMasterPanel } from './components/ScenarioMasterPanel';
import { SaveProjectIcon } from './components/icons/SaveProjectIcon';
import { LoadProjectIcon } from './components/icons/LoadProjectIcon';
import { ResetIcon } from './components/icons/ResetIcon';
import { KeyIcon } from './components/icons/KeyIcon';
import { CopyVideoViralPanel } from './components/CopyVideoViralPanel';
import { VideoIcon } from './components/icons/VideoIcon';
import { LogoVideoIcon } from './components/icons/LogoVideoIcon';
import { TrendingUpIcon } from './components/icons/TrendingUpIcon';
import { LockIcon } from './components/icons/LockIcon';
import { FacebookIcon } from './components/icons/FacebookIcon';
import { checkAndRegisterTrial, TrialStatusResult, preloadIdentity } from './services/firebaseService';
import { activatePremiumKey, verifyPremiumKey, deactivatePremium } from './services/premiumKeyService';


// --- IndexedDB Service Logic (for data persistence) ---

const DB_NAME = 'TBAnimationDB';
const DB_VERSION = 1;
const STATE_STORE_NAME = 'appState';
const FILES_STORE_NAME = 'files';

let db: IDBDatabase;

const initDB = (): Promise<IDBDatabase> => {
    return new Promise((resolve, reject) => {
        if (db) return resolve(db);
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => { console.error('DB error:', request.error); reject('Error opening DB'); };
        request.onsuccess = (event) => { db = (event.target as IDBOpenDBRequest).result; resolve(db); };
        request.onupgradeneeded = (event) => {
            const dbInstance = (event.target as IDBOpenDBRequest).result;
            if (!dbInstance.objectStoreNames.contains(STATE_STORE_NAME)) {
                dbInstance.createObjectStore(STATE_STORE_NAME, { keyPath: 'id' });
            }
            if (!dbInstance.objectStoreNames.contains(FILES_STORE_NAME)) {
                dbInstance.createObjectStore(FILES_STORE_NAME, { keyPath: 'id' });
            }
        };
    });
};

const clearDB = (): Promise<void> => {
    return new Promise(async (resolve, reject) => {
        try {
            const db = await initDB();
            const transaction = db.transaction([STATE_STORE_NAME, FILES_STORE_NAME], 'readwrite');
            transaction.oncomplete = () => resolve();
            transaction.onerror = (event) => {
                console.error("Transaction error on clearing DB:", (event.target as IDBTransaction).error);
                reject(transaction.error);
            };
            transaction.objectStore(STATE_STORE_NAME).clear();
            transaction.objectStore(FILES_STORE_NAME).clear();
        } catch (e) {
            console.error("Failed to initiate DB clearing:", e);
            reject(e);
        }
    });
};

function saveDataToStore<T>(storeName: string, data: T): Promise<void> {
    return new Promise(async (resolve, reject) => {
        const db = await initDB();
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.put(data);
        request.onsuccess = () => resolve();
        request.onerror = () => { console.error(`Error saving to ${storeName}:`, request.error); reject(request.error); };
    });
}

function loadDataFromStore<T>(storeName: string, id: string): Promise<T | null> {
    return new Promise<T | null>((resolve, reject) => {
        initDB().then(db => {
            const transaction = db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(id);
            request.onsuccess = () => {
                resolve((request.result as T) ?? null);
            };
            request.onerror = () => { console.error(`Error loading from ${storeName}:`, request.error); reject(request.error); };
        }).catch(reject);
    });
}

interface SerializableState {
    id: 'appData';
    characters: { id: number; fileId: string | null; isSelected: boolean }[];
    context: { fileId: string | null; use: boolean };
    generatedCharacter: { fileId: string | null };
    generatedImages: { fileId: string }[];
    prompt: string;
    negativePrompt: string;
    contextPrompt: string;
    characterGenPrompt: string;
    characterGenAspectRatio: string;
    contextGenAspectRatio: string;
    aspectRatio: string;
    masterScriptInput: string;
    generatedMasterScript: string;
    masterScriptSceneImages: { sceneIndex: number; fileId: string }[];
    masterScriptVeo3Prompts: Record<number, string>;
    projectName: string;
    // Master Script Presets
    masterAspectRatio: string;
    masterDialogue: 'yes' | 'no';
    masterDialogueLanguage: 'vietnamese' | 'english';
    masterDurationPreset: string;
    masterCustomDuration: string;
    masterMoodPreset: string;
    masterCustomMood: string;
    masterStylePreset: string;
    masterImageSavePreset: 'byProject' | 'byNumber';
    masterAutomationPreset: 'withVeo' | 'noVeo';
    // Viral Video State
    viralVideoFileId: string | null;
    viralVideoAnalyzed: boolean;
    viralContentStrategy: string;
    viralTimingStrategy: string;
    viralVideoAnalysis: string;
}

const CloseIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
);

interface AssetState {
    characters: CharacterSlot[];
    context: ContextSlot;
    generatedCharacter: { file: File | null; previewUrl: string | null };
    generatedImages: GeneratedImage[];
}

// Types for Project Save/Load
interface SerializableFile {
    name: string;
    type: string;
    data: string; // base64
}
interface SerializableProjectState extends Omit<SerializableState, 'id' | 'characters' | 'context' | 'generatedCharacter' | 'generatedImages' | 'masterScriptSceneImages' | 'viralVideoFileId'> {
    characters: { id: number; file: SerializableFile | null; isSelected: boolean }[];
    context: { file: SerializableFile | null; use: boolean };
    generatedCharacter: { file: SerializableFile | null };
    generatedImages: { file: SerializableFile }[];
    masterScriptSceneImages: { sceneIndex: number; file: SerializableFile }[];
    masterScriptVeo3Prompts: Record<number, string>;
    viralVideoFile: SerializableFile | null;
    viralVideoAnalysis: string;
}


const sanitizeFilename = (name: string): string => {
    // Replace invalid filename characters with a hyphen and collapse multiple hyphens
    return name.replace(/[\s/\\?%*:|"<>]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
};

const initialAssetState: AssetState = {
    characters: [
        { id: 1, file: null, previewUrl: null, isSelected: false },
        { id: 2, file: null, previewUrl: null, isSelected: false },
        { id: 3, file: null, previewUrl: null, isSelected: false },
        { id: 4, file: null, previewUrl: null, isSelected: false },
        { id: 5, file: null, previewUrl: null, isSelected: false },
        { id: 6, file: null, previewUrl: null, isSelected: false },
    ],
    context: { file: null, previewUrl: null, use: false },
    generatedCharacter: { file: null, previewUrl: null },
    generatedImages: [],
};

const CREATOR_INFO_LINE_1 = 'App tạo bởi Mạnh Hùng (Facebook - Thiên Bình)';
const CREATOR_INFO_LINE_2 = 'SĐT/Zalo: 0901 333 929';
const AUTHOR_FB_LINK = 'https://www.facebook.com/thien.binh.893430';
const ACTIVATION_DELAY_SECONDS = 9;
const TRIAL_DURATION_MINUTES = 120; // Changed to 120 minutes

// --- Trial Progress Bar Component ---
const TrialProgressBar: React.FC<{ remainingMinutes: number }> = ({ remainingMinutes }) => {
    const totalMinutes = TRIAL_DURATION_MINUTES;
    const progress = Math.max(0, Math.min(100, (remainingMinutes / totalMinutes) * 100));
    
    let barColor = 'bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)]';
    let textColor = 'text-[var(--text-accent)]';
    let warning = false;

    if (remainingMinutes <= 10) {
        barColor = 'bg-red-600';
        textColor = 'text-red-500';
        warning = true;
    }

    return (
        <div className="fixed top-0 left-0 w-full h-10 bg-[var(--background-secondary)] z-40 flex items-center px-4 border-b border-[var(--border-primary)] shadow-md">
            <div className="flex-grow flex items-center gap-3">
                <span className={`text-sm font-bold ${textColor} whitespace-nowrap`}>
                    Dùng thử: Còn {Math.floor(remainingMinutes)} phút
                </span>
                 <div className="flex-grow h-3 bg-[var(--background-tertiary)] rounded-full overflow-hidden relative border border-[var(--border-primary)]">
                    <div 
                        className={`h-full ${barColor} transition-all duration-1000 ease-linear`}
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>
            {warning && (
                <div className="ml-4 animate-pulse text-red-500 font-bold text-sm">
                    Sắp hết giờ!
                </div>
            )}
        </div>
    );
};


const App: React.FC = () => {
    const [assetState, setAssetState, undo, redo, canUndo, canRedo] = useHistoryState<AssetState>(initialAssetState);

    const { characters, context, generatedCharacter, generatedImages } = assetState;

    const [prompt, setPrompt] = useState<string>('');
    const [negativePrompt, setNegativePrompt] = useState<string>('');
    const [contextPrompt, setContextPrompt] = useState<string>('');
    const [characterGenPrompt, setCharacterGenPrompt] = useState<string>('');
    const [characterGenAspectRatio, setCharacterGenAspectRatio] = useState<string>('1:1');
    const [contextGenAspectRatio, setContextGenAspectRatio] = useState<string>('16:9');
    const [lastGeneratedContextUrl, setLastGeneratedContextUrl] = useState<string | null>(null);
    const [aspectRatio, setAspectRatio] = useState<string>('16:9');
    const [libraryImages, setLibraryImages] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isGeneratingContext, setIsGeneratingContext] = useState<boolean>(false);
    const [isGeneratingCharacter, setIsGeneratingCharacter] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [lastUsedCharacters, setLastUsedCharacters] = useState<CharacterSlot[]>([]);
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
    const [activeTab, setActiveTab] = useState('imageGenerator');

    // State for ScenarioMasterPanel to persist across tab switches
    const [masterScriptInput, setMasterScriptInput] = useState('');
    const [generatedMasterScript, setGeneratedMasterScript] = useState('');
    const [isGeneratingMasterScript, setIsGeneratingMasterScript] = useState(false);
    const [masterScriptError, setMasterScriptError] = useState<string | null>(null);
    const [generatingMasterCharacterIds, setGeneratingMasterCharacterIds] = useState<number[]>([]);
    const [masterScriptSceneImages, setMasterScriptSceneImages] = useState<Record<number, GeneratedImage | null>>({});
    const [masterScriptVeo3Prompts, setMasterScriptVeo3Prompts] = useState<Record<number, string>>({});
    const [projectName, setProjectName] = useState('Dự án chưa có tên');
    const [generatingSceneIndex, setGeneratingSceneIndex] = useState<number | null>(null);

    // Scenario Master Presets State (lifted for persistence)
    const [masterAspectRatio, setMasterAspectRatio] = useState('16:9');
    const [masterDialogue, setMasterDialogue] = useState<'yes' | 'no'>('no');
    const [masterDialogueLanguage, setMasterDialogueLanguage] = useState<'vietnamese' | 'english'>('vietnamese');
    const [masterDurationPreset, setMasterDurationPreset] = useState('15s');
    const [masterCustomDuration, setMasterCustomDuration] = useState('');
    const [masterMoodPreset, setMasterMoodPreset] = useState('Hài hước');
    const [masterCustomMood, setMasterCustomMood] = useState('');
    const [masterStylePreset, setMasterStylePreset] = useState('pixar_style_3d');
    const [masterImageSavePreset, setMasterImageSavePreset] = useState<'byProject' | 'byNumber'>('byProject');
    const [masterAutomationPreset, setMasterAutomationPreset] = useState<'withVeo' | 'noVeo'>('withVeo');


    // Viral Video Copy State
    const [viralVideo, setViralVideo] = useState<{ file: File; previewUrl: string } | null>(null);
    const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
    const [viralVideoAnalyzed, setViralVideoAnalyzed] = useState(false);
    const [viralContentStrategy, setViralContentStrategy] = useState<string>('100%');
    const [viralTimingStrategy, setViralTimingStrategy] = useState<string>('8s');
    const [viralVideoAnalysis, setViralVideoAnalysis] = useState<string>('');


    // State for persistence
    const [isLoaded, setIsLoaded] = useState(false);
    const [isProjectLoading, setIsProjectLoading] = useState<boolean>(false);
    const saveTimeoutRef = useRef<number | null>(null);
    const loadProjectInputRef = useRef<HTMLInputElement>(null);

    // API Key Management State
    const [isApiModalOpen, setIsApiModalOpen] = useState(false);
    const [apiKeysInput, setApiKeysInput] = useState('');
    
    // Trial Mode State
    const [trialStatus, setTrialStatus] = useState<'loading' | 'idle' | 'activating' | 'active' | 'expired' | 'checking_firebase'>('loading');
    const [trialCountdown, setTrialCountdown] = useState(ACTIVATION_DELAY_SECONDS);
    const [remainingMinutes, setRemainingMinutes] = useState(TRIAL_DURATION_MINUTES);
	// Premium Key State
const [isPremium, setIsPremium] = useState(false);
// Không còn premiumApiKeys
const [showPremiumModal, setShowPremiumModal] = useState(false);
const [premiumKeyInput, setPremiumKeyInput] = useState('');
const [premiumActivating, setPremiumActivating] = useState(false);
const [premiumMessage, setPremiumMessage] = useState('');


    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
    }, [theme]);
	// Check premium status on mount
useEffect(() => {
    const checkPremium = async () => {
        const status = await verifyPremiumKey();
        if (status.isActive) {
            setIsPremium(true);
            // Premium chỉ là license, không có Gemini keys
            console.log('✅ Premium activated successfully');
        }
        
        // Load user keys từ localStorage
        const savedKeys = localStorage.getItem('geminiApiKeys');
        if (savedKeys) {
            setApiKeysInput(savedKeys);
            const keysArray = savedKeys.split('\n').map(k => k.trim()).filter(Boolean);
            if (keysArray.length > 0) {
                setApiKeys(keysArray);
                console.log('✅ User keys loaded:', keysArray.length, 'keys');
            }
        }
    };
    checkPremium();
}, []);
    
    // --- Trial Mode Effect with Firebase ---
    useEffect(() => {
        // Trigger background load of IP and Fingerprint immediately to speed up the check
        preloadIdentity();

        // Initial quick check with LocalStorage to prevent flicker if user is already active
        const storedTrialData = localStorage.getItem('trialData');
        
        if (storedTrialData) {
            try {
                const { startTime, status } = JSON.parse(storedTrialData);
                if (status === 'active') {
                    const elapsedMinutes = (Date.now() - startTime) / (1000 * 60);
                    if (elapsedMinutes >= TRIAL_DURATION_MINUTES) {
                        setTrialStatus('expired');
                        setRemainingMinutes(0);
                    } else {
                        setTrialStatus('active');
                        setRemainingMinutes(TRIAL_DURATION_MINUTES - elapsedMinutes);
                        
                        // Background check to validate with Firebase
                        checkAndRegisterTrial().then(result => {
                             if (!result.allowed) {
                                setTrialStatus('expired');
                                setRemainingMinutes(0);
                                localStorage.setItem('trialData', JSON.stringify({ startTime: 0, status: 'expired' }));
                             }
                        });
                    }
                } else if (status === 'expired') {
                    setTrialStatus('expired');
                    setRemainingMinutes(0);
                } else {
                    setTrialStatus('idle');
                }
            } catch (e) {
                console.error("Error parsing local trial data", e);
                setTrialStatus('idle');
            }
        } else {
            setTrialStatus('idle');
        }
    }, []);

    // Countdown logic for activation
    useEffect(() => {
        let timer: number;
        if (trialStatus === 'activating') {
            if (trialCountdown > 0) {
                timer = window.setTimeout(() => setTrialCountdown(prev => prev - 1), 1000);
            } else {
                // Countdown finished, verify with Firebase
                setTrialStatus('checking_firebase');
                checkAndRegisterTrial().then((result: TrialStatusResult) => {
                    if (result.allowed) {
                        const now = Date.now();
                        // Store local start time if it's a new session or restore based on server time
                        // Approximate local start time based on remaining minutes
                        const estimatedStartTime = now - ((TRIAL_DURATION_MINUTES - result.remainingMinutes) * 60 * 1000);
                        
                        localStorage.setItem('trialData', JSON.stringify({ 
                            startTime: estimatedStartTime, 
                            status: 'active' 
                        }));
                        
                        setRemainingMinutes(result.remainingMinutes);
                        setTrialStatus('active');
                    } else {
                        localStorage.setItem('trialData', JSON.stringify({ startTime: 0, status: 'expired' }));
                        setRemainingMinutes(0);
                        setTrialStatus('expired');
                    }
                });
            }
        }
        return () => clearTimeout(timer);
    }, [trialStatus, trialCountdown]);

    // Minute ticker for active trial
    useEffect(() => {
        let interval: number;
        if (trialStatus === 'active') {
            interval = window.setInterval(() => {
                setRemainingMinutes(prev => {
                    const newValue = prev - (1/6); // Decrease by 10 seconds worth of minutes approx (check often)
                    if (newValue <= 0) {
                        setTrialStatus('expired');
                        return 0;
                    }
                    return newValue;
                });
            }, 10000); // Check every 10 seconds locally
        }
        return () => clearInterval(interval);
    }, [trialStatus]);

    const handleStartTrial = () => {
        setTrialStatus('activating');
        setTrialCountdown(ACTIVATION_DELAY_SECONDS);
    };
	const handleActivatePremium = async () => {
    if (!premiumKeyInput.trim()) {
        setPremiumMessage('Vui lòng nhập mã kích hoạt');
        return;
    }
    
    setPremiumActivating(true);
    setPremiumMessage('');
    
    try {
        const result = await activatePremiumKey(premiumKeyInput.trim());
        
        if (result.isActive) {
    setIsPremium(true);
    // Premium chỉ là license, không set Gemini keys
    setPremiumMessage(result.message);
            setPremiumKeyInput('');
            
            // Close modal after 2 seconds
            setTimeout(() => {
                setShowPremiumModal(false);
                setPremiumMessage('');
            }, 2000);
        } else {
            setPremiumMessage(result.message);
        }
    } catch (error) {
        setPremiumMessage('Lỗi kết nối. Vui lòng thử lại.');
    } finally {
        setPremiumActivating(false);
    }
};

    // --- Data Persistence Effects ---
    useEffect(() => {
        // Load API Keys first
        const savedKeys = localStorage.getItem('geminiApiKeys');
        if (savedKeys) {
            setApiKeysInput(savedKeys);
            const keysArray = savedKeys.split('\n').map(k => k.trim()).filter(Boolean);
            if (keysArray.length > 0) {
                setApiKeys(keysArray);
            }
        }

        const loadData = async () => {
            try {
                const savedState = await loadDataFromStore<SerializableState>(STATE_STORE_NAME, 'appData');
                if (!savedState) return;
                
                // Load simple states
                setPrompt(savedState.prompt);
                setNegativePrompt(savedState.negativePrompt);
                setContextPrompt(savedState.contextPrompt);
                setCharacterGenPrompt(savedState.characterGenPrompt);
                setCharacterGenAspectRatio(savedState.characterGenAspectRatio);
                setContextGenAspectRatio(savedState.contextGenAspectRatio);
                setAspectRatio(savedState.aspectRatio);
                setMasterScriptInput(savedState.masterScriptInput);
                setGeneratedMasterScript(savedState.generatedMasterScript);
                setMasterScriptVeo3Prompts(savedState.masterScriptVeo3Prompts || {});
                setProjectName(savedState.projectName || 'Dự án chưa có tên');
                
                // Load Master Script Presets
                setMasterAspectRatio(savedState.masterAspectRatio || '16:9');
                setMasterDialogue(savedState.masterDialogue || 'no');
                setMasterDialogueLanguage(savedState.masterDialogueLanguage || 'vietnamese');
                setMasterDurationPreset(savedState.masterDurationPreset || '15s');
                setMasterCustomDuration(savedState.masterCustomDuration || '');
                setMasterMoodPreset(savedState.masterMoodPreset || 'Hài hước');
                setMasterCustomMood(savedState.masterCustomMood || '');
                setMasterStylePreset(savedState.masterStylePreset || 'pixar_style_3d');
                setMasterImageSavePreset(savedState.masterImageSavePreset || 'byProject');
                setMasterAutomationPreset(savedState.masterAutomationPreset || 'withVeo');

                // Load Viral Video State
                setViralVideoAnalyzed(savedState.viralVideoAnalyzed || false);
                setViralContentStrategy(savedState.viralContentStrategy || '100%');
                setViralTimingStrategy(savedState.viralTimingStrategy || '8s');
                setViralVideoAnalysis(savedState.viralVideoAnalysis || '');

                // Load files and reconstruct assetState
                const newAssetState: AssetState = { characters: [], context: { file: null, previewUrl: null, use: false }, generatedCharacter: { file: null, previewUrl: null }, generatedImages: [] };
                const loadedLibraryImages: string[] = [];

                const characterPromises = savedState.characters.map(async (c) => {
                    const fileData = c.fileId ? await loadDataFromStore<{id: string, file: File}>(FILES_STORE_NAME, c.fileId) : null;
                    const file = fileData?.file ?? null;
                    const previewUrl = file ? URL.createObjectURL(file) : null;
                    if(previewUrl) loadedLibraryImages.push(previewUrl);
                    return { ...c, file, previewUrl };
                });
                newAssetState.characters = await Promise.all(characterPromises);
                
                const contextFileData = savedState.context.fileId ? await loadDataFromStore<{id: string, file: File}>(FILES_STORE_NAME, savedState.context.fileId) : null;
                const contextFile = contextFileData?.file ?? null;
                const contextPreviewUrl = contextFile ? URL.createObjectURL(contextFile) : null;
                if(contextPreviewUrl) loadedLibraryImages.push(contextPreviewUrl);
                newAssetState.context = { file: contextFile, previewUrl: contextPreviewUrl, use: savedState.context.use };

                const genCharFileData = savedState.generatedCharacter.fileId ? await loadDataFromStore<{id: string, file: File}>(FILES_STORE_NAME, savedState.generatedCharacter.fileId) : null;
                const genCharFile = genCharFileData?.file ?? null;
                const genCharPreviewUrl = genCharFile ? URL.createObjectURL(genCharFile) : null;
                newAssetState.generatedCharacter = { file: genCharFile, previewUrl: genCharPreviewUrl };

                const genImagePromises = savedState.generatedImages.map(async (img) => {
                    const fileData = await loadDataFromStore<{id: string, file: File}>(FILES_STORE_NAME, img.fileId);
                    const file = fileData?.file;
                    if (!file) return null;
                    const previewUrl = URL.createObjectURL(file);
                    if(previewUrl) loadedLibraryImages.push(previewUrl);
                    return { file, previewUrl };
                });
                newAssetState.generatedImages = (await Promise.all(genImagePromises)).filter((img): img is GeneratedImage => img !== null);
                
                // Load master script scene images
                const sceneImages: Record<number, GeneratedImage | null> = {};
                if (savedState.masterScriptSceneImages) {
                    const sceneImagePromises = savedState.masterScriptSceneImages.map(async (img) => {
                        const fileData = await loadDataFromStore<{id: string, file: File}>(FILES_STORE_NAME, img.fileId);
                        const file = fileData?.file;
                        if (!file) return null;
                        const previewUrl = URL.createObjectURL(file);
                        if (previewUrl) loadedLibraryImages.push(previewUrl);
                        return { sceneIndex: img.sceneIndex, image: { file, previewUrl } };
                    });
                    const loadedSceneImages = (await Promise.all(sceneImagePromises)).filter((item): item is { sceneIndex: number; image: GeneratedImage } => item !== null);
                    for (const item of loadedSceneImages) {
                        sceneImages[item.sceneIndex] = item.image;
                    }
                }
                setMasterScriptSceneImages(sceneImages);

                // Load viral video
                if (savedState.viralVideoFileId) {
                    const viralVideoData = await loadDataFromStore<{id: string, file: File}>(FILES_STORE_NAME, savedState.viralVideoFileId);
                    if (viralVideoData?.file) {
                        setViralVideo({ file: viralVideoData.file, previewUrl: URL.createObjectURL(viralVideoData.file) });
                    }
                }
                
                setAssetState(newAssetState, true); // Use replaceState to avoid history on initial load
                setLibraryImages(prev => Array.from(new Set([...loadedLibraryImages, ...prev])));

            } catch (e) {
                console.error("Failed to load data from IndexedDB", e);
            } finally {
                setIsLoaded(true);
            }
        };
        loadData();
    }, []); // Runs only on mount

    const saveData = useCallback(async (
        stateToSave: {
            assetState: AssetState;
            prompt: string; negativePrompt: string; contextPrompt: string; characterGenPrompt: string;
            characterGenAspectRatio: string; contextGenAspectRatio: string; aspectRatio: string;
            masterScriptInput: string; generatedMasterScript: string;
            masterScriptSceneImages: Record<number, GeneratedImage | null>;
            masterScriptVeo3Prompts: Record<number, string>;
            projectName: string;
            masterAspectRatio: string; masterDialogue: 'yes' | 'no'; masterDialogueLanguage: 'vietnamese' | 'english';
            masterDurationPreset: string; masterCustomDuration: string; masterMoodPreset: string;
            masterCustomMood: string; masterStylePreset: string; masterImageSavePreset: 'byProject' | 'byNumber';
            masterAutomationPreset: 'withVeo' | 'noVeo';
            viralVideo: { file: File; previewUrl: string } | null;
            viralVideoAnalyzed: boolean; viralContentStrategy: string; viralTimingStrategy: string;
            viralVideoAnalysis: string;
        }
    ): Promise<boolean> => {
        try {
            const { 
                assetState: currentAssetState, 
                masterScriptSceneImages: currentMasterScriptSceneImages,
                viralVideo: currentViralVideo,
                ...simpleStates 
            } = stateToSave;
            const { characters, context, generatedCharacter, generatedImages } = currentAssetState;
    
            const serializableState: SerializableState = {
                id: 'appData',
                ...simpleStates,
                characters: [],
                context: { fileId: null, use: context.use },
                generatedCharacter: { fileId: null },
                generatedImages: [],
                generatedMasterScript: generatedMasterScript || '',
                masterScriptSceneImages: [],
                viralVideoFileId: null,
            };
    
            const fileSavePromises: Promise<void>[] = [];
    
            serializableState.characters = characters.map(c => {
                const fileId = c.file ? `character-${c.id}` : null;
                if (c.file && fileId) {
                    fileSavePromises.push(saveDataToStore(FILES_STORE_NAME, { id: fileId, file: c.file }));
                }
                return { id: c.id, fileId, isSelected: c.isSelected };
            });
    
            if (context.file) {
                const fileId = 'context';
                serializableState.context.fileId = fileId;
                fileSavePromises.push(saveDataToStore(FILES_STORE_NAME, { id: fileId, file: context.file }));
            }
    
            if (generatedCharacter.file) {
                const fileId = 'generated-character';
                serializableState.generatedCharacter.fileId = fileId;
                fileSavePromises.push(saveDataToStore(FILES_STORE_NAME, { id: fileId, file: generatedCharacter.file }));
            }
    
            serializableState.generatedImages = generatedImages.map((img, index) => {
                const fileId = `generated-image-${index}`;
                fileSavePromises.push(saveDataToStore(FILES_STORE_NAME, { id: fileId, file: img.file }));
                return { fileId };
            });
    
            serializableState.masterScriptSceneImages = Object.entries(currentMasterScriptSceneImages)
                .filter((entry): entry is [string, GeneratedImage] => !!entry[1]?.file)
                .map(([sceneIndex, img]) => {
                    const fileId = `scene-image-${sceneIndex}`;
                    fileSavePromises.push(saveDataToStore(FILES_STORE_NAME, { id: fileId, file: img.file }));
                    return { sceneIndex: Number(sceneIndex), fileId };
                });

            if (currentViralVideo?.file) {
                const fileId = 'viral-video';
                serializableState.viralVideoFileId = fileId;
                fileSavePromises.push(saveDataToStore(FILES_STORE_NAME, { id: fileId, file: currentViralVideo.file }));
            }
    
            await Promise.all(fileSavePromises);
            await saveDataToStore(STATE_STORE_NAME, serializableState);
            return true;
        } catch (e) {
            console.error("Failed to save data to IndexedDB", e);
            return false;
        }
    }, []);

    useEffect(() => {
        if (!isLoaded) return;
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        
        const currentStateSnapshot = {
            assetState, prompt, negativePrompt, contextPrompt, characterGenPrompt,
            characterGenAspectRatio, contextGenAspectRatio, aspectRatio,
            masterScriptInput, generatedMasterScript, masterScriptSceneImages, 
            masterScriptVeo3Prompts, projectName,
            masterAspectRatio, masterDialogue, masterDialogueLanguage,
            masterDurationPreset, masterCustomDuration, masterMoodPreset,
            masterCustomMood, masterStylePreset, masterImageSavePreset,
            masterAutomationPreset,
            viralVideo, viralVideoAnalyzed, viralContentStrategy, viralTimingStrategy,
            viralVideoAnalysis,
        };

        saveTimeoutRef.current = window.setTimeout(() => saveData(currentStateSnapshot), 1000); // Debounce saves

        return () => {
            if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        };

    }, [
        isLoaded, saveData, assetState, prompt, negativePrompt, contextPrompt,
        characterGenPrompt, characterGenAspectRatio, contextGenAspectRatio,
        aspectRatio, masterScriptInput, generatedMasterScript,
        masterScriptSceneImages, masterScriptVeo3Prompts, projectName,
        masterAspectRatio, masterDialogue, masterDialogueLanguage, masterDurationPreset,
        masterCustomDuration, masterMoodPreset, masterCustomMood, masterStylePreset,
        masterImageSavePreset, masterAutomationPreset, viralVideo, viralVideoAnalyzed, 
        viralContentStrategy, viralTimingStrategy, viralVideoAnalysis,
    ]);

    const toggleTheme = () => {
        setTheme(prevTheme => (prevTheme === 'dark' ? 'light' : 'dark'));
    };

    // State for the edit modal
    const [editingState, setEditingState] = useState<{
        file: File;
        previewUrl: string;
        type: 'generatedCharacter' | 'context' | 'characterSlot' | 'generatedResult' | 'sceneImage';
        id?: number; // for characterSlot
        index?: number; // for generatedResult & sceneImage
        characterReferences?: CharacterSlot[];
    } | null>(null);

    const [modalImage, setModalImage, undoModalImage, redoModalImage, canUndoModal, canRedoModal] = useHistoryState<{ file: File; previewUrl: string } | null>(null);
    const [editPrompt, setEditPrompt] = useState('');
    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        if (editingState) {
            setModalImage({ file: editingState.file, previewUrl: editingState.previewUrl }, true);
        }
    }, [editingState]);


    const fileToBase64 = (file: File): Promise<{ data: string, mimeType: string }> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                const result = reader.result as string;
                const base64Data = result.split(',')[1];
                resolve({ data: base64Data, mimeType: file.type });
            };
            reader.onerror = (error) => reject(error);
        });
    };
    
    const base64ToFile = (base64: string, filename: string, mimeType: string): File => {
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: mimeType });
        return new File([blob], filename, { type: mimeType });
    };

    const addImageToLibrary = useCallback((imageUrl: string) => {
        setLibraryImages(prev => {
            const imageSet = new Set([imageUrl, ...prev]);
            return Array.from(imageSet);
        });
    }, []);

    const addImagesToLibrary = useCallback((imageUrls: string[]) => {
        setLibraryImages(prev => {
            const imageSet = new Set([...imageUrls, ...prev]);
            return Array.from(imageSet);
        });
    }, []);

    const handleCharacterImageUpload = useCallback((id: number, file: File) => {
        const previewUrl = URL.createObjectURL(file);
        setAssetState(prev => ({
            ...prev,
            characters: prev.characters.map(c => c.id === id ? { ...c, file, previewUrl } : c),
        }));
        addImageToLibrary(previewUrl);
    }, [setAssetState, addImageToLibrary]);

    const handleCharacterImageRemove = useCallback((id: number) => {
        setAssetState(prev => ({
            ...prev,
            characters: prev.characters.map(c => 
                c.id === id 
                ? { ...c, file: null, previewUrl: null } 
                : c
            ),
        }));
    }, [setAssetState]);

    const handleCharacterSelect = (id: number) => {
        setAssetState(prev => ({
            ...prev,
            characters: prev.characters.map(c =>
                c.id === id ? { ...c, isSelected: !c.isSelected } : c
            ),
        }));
    };

    const handleContextImageUpload = useCallback((file: File) => {
        const previewUrl = URL.createObjectURL(file);
        setAssetState(prev => ({ ...prev, context: { ...prev.context, file, previewUrl } }));
        addImageToLibrary(previewUrl);
        return previewUrl;
    }, [setAssetState, addImageToLibrary]);

    const handleContextUseToggle = () => {
        setAssetState(prev => ({ ...prev, context: { ...prev.context, use: !prev.context.use } }));
    };
    
    const handleGenerateCharacter = useCallback(async () => {
        if (!characterGenPrompt.trim()) {
            setError('Vui lòng nhập mô tả nhân vật.');
            return;
        }
        setIsGeneratingCharacter(true);
        setError(null);
        try {
            const imageBase64 = await generateCharacterImage(characterGenPrompt, characterGenAspectRatio);
            const imageFile = base64ToFile(imageBase64, `character-${Date.now()}.png`, 'image/png');
            const previewUrl = URL.createObjectURL(imageFile);
            setAssetState(prev => ({ ...prev, generatedCharacter: { file: imageFile, previewUrl: previewUrl } }));
        } catch (e) {
            console.error(e);
            setError(e instanceof Error ? e.message : 'Không thể tạo ảnh nhân vật.');
        } finally {
            setIsGeneratingCharacter(false);
        }
    }, [characterGenPrompt, characterGenAspectRatio, setAssetState]);

    const handleAssignCharacter = useCallback((id: number) => {
        if (!generatedCharacter.file || !generatedCharacter.previewUrl) return;

        const charToAssign = { ...generatedCharacter };

        setAssetState(prev => ({
            ...prev,
            characters: prev.characters.map(c => 
                c.id === id 
                    ? { ...c, file: charToAssign.file, previewUrl: charToAssign.previewUrl, isSelected: c.isSelected }
                    : c
            ),
            generatedCharacter: { file: null, previewUrl: null }
        }));
        addImageToLibrary(charToAssign.previewUrl!);
    }, [generatedCharacter, addImageToLibrary, setAssetState]);


    const handleGenerateContext = useCallback(async () => {
        if (!contextPrompt.trim()) {
            setError('Vui lòng nhập mô tả bối cảnh.');
            return;
        }
        setIsGeneratingContext(true);
        setError(null);
        try {
            const imageBase64 = await generateContextImage(contextPrompt, contextGenAspectRatio);
            const imageFile = base64ToFile(imageBase64, `context-${Date.now()}.png`, 'image/png');
            const url = handleContextImageUpload(imageFile);
            setLastGeneratedContextUrl(url);
        } catch (e) {
            console.error(e);
            setError(e instanceof Error ? e.message : 'Không thể tạo ảnh bối cảnh.');
        } finally {
            setIsGeneratingContext(false);
        }
    }, [contextPrompt, contextGenAspectRatio, handleContextImageUpload]);
    
    const handleGenerate = useCallback(async () => {
        const selectedCharacters = characters.filter(c => c.isSelected && c.file);
        
        if (selectedCharacters.length === 0) {
            setError('Vui lòng chọn và tải lên ít nhất một ảnh nhân vật tham chiếu.');
            return;
        }
        if (!prompt.trim()) {
            setError('Vui lòng nhập câu lệnh mô tả.');
            return;
        }

        setLastUsedCharacters(selectedCharacters);
        setIsLoading(true);
        setError(null);
        setAssetState(prev => ({...prev, generatedImages: []}));

        try {
            const characterImages = await Promise.all(
                selectedCharacters.map(async (c) => ({
                    id: c.id,
                    imageData: await fileToBase64(c.file!)
                }))
            );
            const contextImage = context.use && context.file ? await fileToBase64(context.file) : null;

            const newImageBase64Array = await generateImages(prompt, negativePrompt, characterImages, contextImage, aspectRatio);
            
            const newImageFiles = newImageBase64Array.map((base64, index) => {
                const file = base64ToFile(base64, `generated-${Date.now()}-${index}.png`, 'image/png');
                const previewUrl = URL.createObjectURL(file);
                return { file, previewUrl };
            });
            
            setAssetState(prev => ({...prev, generatedImages: newImageFiles}));
            addImagesToLibrary(newImageFiles.map(img => img.previewUrl));

        } catch (e) {
            console.error(e);
            setError(e instanceof Error ? e.message : 'Đã xảy ra lỗi không xác định.');
        } finally {
            setIsLoading(false);
        }
    }, [characters, context, prompt, negativePrompt, aspectRatio, addImagesToLibrary, setAssetState]);

    const handleCharacterOrderChange = useCallback((dragIndex: number, dropIndex: number) => {
        setAssetState(prev => {
            const newCharacters = [...prev.characters];
            const dragItem = newCharacters[dragIndex];
            newCharacters.splice(dragIndex, 1);
            newCharacters.splice(dropIndex, 0, dragItem);
            return { ...prev, characters: newCharacters };
        });
    }, [setAssetState]);

    const handleOpenEditModal = useCallback((file: File, type: 'generatedCharacter' | 'context' | 'characterSlot', id?: number) => {
        if (!file) return;
        setEditingState({
            file,
            previewUrl: URL.createObjectURL(file),
            type,
            id,
        });
    }, []);
    
    const handleOpenEditModalForScene = useCallback((file: File, index: number, characterReferences: CharacterSlot[]) => {
        if (!file) return;
        setEditingState({
            file,
            previewUrl: URL.createObjectURL(file),
            type: 'sceneImage',
            index,
            characterReferences,
        });
    }, []);

    const handleOpenEditModalForResult = useCallback((file: File, index: number) => {
        if (!file) return;
        setEditingState({
            file,
            previewUrl: URL.createObjectURL(file),
            type: 'generatedResult',
            index,
            characterReferences: lastUsedCharacters,
        });
    }, [lastUsedCharacters]);


    const handleCloseEditModal = useCallback(() => {
        setEditingState(null);
        setEditPrompt('');
        setError(null);
    }, []);

    const handleConfirmEdit = useCallback(async () => {
        if (!editingState || !modalImage || !editPrompt.trim()) return;
        
        setIsEditing(true);
        setError(null);
        try {
            const { data, mimeType } = await fileToBase64(modalImage.file);
            
            let newBase64: string;
            if ((editingState.type === 'generatedResult' || editingState.type === 'sceneImage') && editingState.characterReferences && editingState.characterReferences.length > 0) {
                 const characterImages = await Promise.all(
                    editingState.characterReferences
                        .filter(c => c.file)
                        .map(async (c) => ({
                            id: c.id,
                            imageData: await fileToBase64(c.file!)
                        }))
                );
                newBase64 = await editImage({ data, mimeType }, editPrompt, characterImages);
            } else {
                newBase64 = await editImage({ data, mimeType }, editPrompt);
            }

            const newFile = base64ToFile(newBase64, `edited-${editingState.type}-${Date.now()}.png`, 'image/png');
            const newPreviewUrl = URL.createObjectURL(newFile);
            
            setModalImage({ file: newFile, previewUrl: newPreviewUrl });
            setEditPrompt('');

        } catch (e) {
            console.error(e);
            setError(e instanceof Error ? e.message : 'Không thể chỉnh sửa ảnh.');
        } finally {
            setIsEditing(false);
        }
    }, [editingState, editPrompt, modalImage, setModalImage]);

    const handleSaveChangesAndClose = useCallback(() => {
        if (!editingState || !modalImage) return;

        const { file: newFile, previewUrl: newPreviewUrl } = modalImage;

        if (editingState.type === 'sceneImage' && typeof editingState.index !== 'undefined') {
            setMasterScriptSceneImages(prev => ({
                ...prev,
                [editingState.index!]: {file: newFile, previewUrl: newPreviewUrl}
            }));
        } else if (editingState.type === 'generatedResult' && typeof editingState.index !== 'undefined') {
            setAssetState(prev => {
                const newImages = [...prev.generatedImages];
                newImages[editingState.index!] = { file: newFile, previewUrl: newPreviewUrl };
                return { ...prev, generatedImages: newImages };
            });
        } else if (editingState.type === 'characterSlot' && typeof editingState.id !== 'undefined') {
             setAssetState(prev => ({
                ...prev,
                characters: prev.characters.map(c => c.id === editingState.id ? { ...c, file: newFile, previewUrl: newPreviewUrl } : c)
             }));
        } else if (editingState.type === 'context') {
             setAssetState(prev => ({...prev, context: { ...prev.context, file: newFile, previewUrl: newPreviewUrl } }));
        } else if (editingState.type === 'generatedCharacter') {
             setAssetState(prev => ({...prev, generatedCharacter: { file: newFile, previewUrl: newPreviewUrl } }));
        }
        
        addImageToLibrary(newPreviewUrl);
        handleCloseEditModal();
    }, [editingState, modalImage, addImageToLibrary, handleCloseEditModal, setAssetState]);

    const handleUploadToResults = useCallback((file: File) => {
        const previewUrl = URL.createObjectURL(file);
        const newImage = { file, previewUrl };
        setAssetState(prev => ({
            ...prev,
            generatedImages: [...prev.generatedImages, newImage]
        }));
        addImageToLibrary(previewUrl);
    }, [setAssetState, addImageToLibrary]);

    const handleGenerateCharacterFromMasterScript = useCallback(async (characterId: number, prompt: string, aspectRatio: string) => {
        setGeneratingMasterCharacterIds(prev => [...new Set([...prev, characterId])]);
        setMasterScriptError(null);
        try {
            const imageBase64 = await generateCharacterImage(prompt, aspectRatio);
            const imageFile = base64ToFile(imageBase64, `character-master-${characterId}-${Date.now()}.png`, 'image/png');
            const previewUrl = URL.createObjectURL(imageFile);

            setAssetState(prev => ({
                ...prev,
                characters: prev.characters.map(c =>
                    c.id === characterId
                        ? { ...c, file: imageFile, previewUrl: previewUrl }
                        : c
                ),
            }));

            addImageToLibrary(previewUrl);
        } catch (e) {
            console.error(e);
            const errorMessage = e instanceof Error ? e.message : 'Không thể tạo ảnh nhân vật từ kịch bản.';
            setMasterScriptError(errorMessage);
        } finally {
            setGeneratingMasterCharacterIds(prev => prev.filter(id => id !== characterId));
        }
    }, [setAssetState, addImageToLibrary]);

    const handleGenerateSceneImage = useCallback(async (
        sceneIndex: number,
        prompt: string,
        characterRefs: CharacterSlot[],
        aspectRatio: string,
        contextImageFile: File | null
    ) => {
        setGeneratingSceneIndex(sceneIndex);
        setMasterScriptError(null);
        try {
            const characterImages = await Promise.all(
                characterRefs
                    .filter(c => c.file)
                    .map(async (c) => ({
                        id: c.id,
                        imageData: await fileToBase64(c.file!)
                    }))
            );

            if (characterImages.length !== characterRefs.length) {
                throw new Error("Một hoặc nhiều nhân vật được tham chiếu trong cảnh này chưa có ảnh. Vui lòng tạo hoặc tải ảnh cho các nhân vật đó trước.");
            }
            
            const contextImage = contextImageFile ? await fileToBase64(contextImageFile) : null;
            const imageBase64 = await generateSceneImage(prompt, characterImages, aspectRatio, contextImage);
            
            const imageFile = base64ToFile(imageBase64, `scene-${sceneIndex}-${Date.now()}.png`, 'image/png');
            const previewUrl = URL.createObjectURL(imageFile);

            setMasterScriptSceneImages(prev => ({
                ...prev,
                [sceneIndex]: { file: imageFile, previewUrl }
            }));
            addImageToLibrary(previewUrl);

        } catch (e) {
            console.error(e);
            const errorMessage = e instanceof Error ? e.message : `Không thể tạo ảnh cho cảnh ${sceneIndex + 1}.`;
            setMasterScriptError(errorMessage);
        } finally {
            setGeneratingSceneIndex(null);
        }
    }, [addImageToLibrary]);
    
    const handleGenerateSceneImageAutomated = useCallback(async (
        sceneIndex: number,
        prompt: string,
        characterRefs: CharacterSlot[],
        aspectRatio: string,
        contextImageFile: File | null
    ): Promise<GeneratedImage | null> => {
        setGeneratingSceneIndex(sceneIndex);
        setMasterScriptError(null);
        try {
            const characterImages = await Promise.all(
                characterRefs
                    .filter(c => c.file)
                    .map(async (c) => ({
                        id: c.id,
                        imageData: await fileToBase64(c.file!)
                    }))
            );

            if (characterImages.length !== characterRefs.length) {
                throw new Error("Một hoặc nhiều nhân vật được tham chiếu trong cảnh này chưa có ảnh. Vui lòng tạo hoặc tải ảnh cho các nhân vật đó trước.");
            }
            
            const contextImage = contextImageFile ? await fileToBase64(contextImageFile) : null;
            const imageBase64 = await generateSceneImage(prompt, characterImages, aspectRatio, contextImage);
            const imageFile = base64ToFile(imageBase64, `scene-${sceneIndex}-${Date.now()}.png`, 'image/png');
            const previewUrl = URL.createObjectURL(imageFile);

            const newImage = { file: imageFile, previewUrl };
            setMasterScriptSceneImages(prev => ({ ...prev, [sceneIndex]: newImage }));
            addImageToLibrary(previewUrl);
            return newImage;

        } catch (e) {
            console.error(e);
            const errorMessage = e instanceof Error ? e.message : `Không thể tạo ảnh cho cảnh ${sceneIndex + 1}.`;
            setMasterScriptError(errorMessage);
            // Re-throw to be caught by the automation handler
            throw e;
        } finally {
            setGeneratingSceneIndex(null);
        }
    }, [addImageToLibrary]);

    const handleMasterScriptChange = (script: string) => {
        setGeneratedMasterScript(script);
        // The generation process explicitly clears the script first by passing an empty string.
        // We use this signal to also clear the associated scene images and prompts.
        if (script === '') {
            setMasterScriptSceneImages({});
            setMasterScriptVeo3Prompts({});
        }
    };
    
    // --- Project Save/Load Logic ---
    const fileToBase64Data = async (file: File): Promise<SerializableFile> => {
        const { data } = await fileToBase64(file); // fileToBase64 already exists
        return { name: file.name, type: file.type, data };
    };

    const handleSaveProject = async () => {
        try {
            setError(null);
            const projectData: SerializableProjectState = {
                prompt, negativePrompt, contextPrompt, characterGenPrompt,
                characterGenAspectRatio, contextGenAspectRatio, aspectRatio,
                masterScriptInput, generatedMasterScript, projectName, masterScriptVeo3Prompts,
                masterAspectRatio, masterDialogue, masterDialogueLanguage,
                masterDurationPreset, masterCustomDuration, masterMoodPreset,
                masterCustomMood, masterStylePreset, masterImageSavePreset,
                masterAutomationPreset,
                viralVideoAnalyzed, viralContentStrategy, viralTimingStrategy,
                viralVideoAnalysis,
                characters: await Promise.all(characters.map(async c => ({
                    id: c.id,
                    isSelected: c.isSelected,
                    file: c.file ? await fileToBase64Data(c.file) : null
                }))),
                context: {
                    use: context.use,
                    file: context.file ? await fileToBase64Data(context.file) : null
                },
                generatedCharacter: {
                    file: generatedCharacter.file ? await fileToBase64Data(generatedCharacter.file) : null
                },
                generatedImages: await Promise.all(generatedImages.map(async img => ({
                    file: await fileToBase64Data(img.file)
                }))),
                masterScriptSceneImages: await Promise.all(
                    Object.entries(masterScriptSceneImages)
                        .filter((entry): entry is [string, GeneratedImage] => !!entry[1]?.file)
                        .map(async ([sceneIndex, img]) => ({
                            sceneIndex: Number(sceneIndex),
                            file: await fileToBase64Data(img.file)
                        }))
                ),
                viralVideoFile: viralVideo ? await fileToBase64Data(viralVideo.file) : null,
            };

            const jsonString = JSON.stringify(projectData, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });

            // Use the reliable anchor tag download method
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${sanitizeFilename(projectName || 'tb-master-animation-project')}.tbmap`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
        } catch (e) {
            console.error("Failed to save project", e);
            setError(e instanceof Error ? e.message : "Đã xảy ra lỗi không xác định khi lưu dự án.");
        }
    };

    const handleLoadProject = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsProjectLoading(true);
        setError(null);
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const text = event.target?.result as string;
                const projectData = JSON.parse(text) as SerializableProjectState;

                // Basic validation
                if (!projectData.characters || typeof projectData.prompt === 'undefined') {
                    throw new Error("Tệp dự án không hợp lệ hoặc bị hỏng.");
                }

                const newAssetState: AssetState = {
                    characters: [],
                    context: { file: null, previewUrl: null, use: false },
                    generatedCharacter: { file: null, previewUrl: null },
                    generatedImages: []
                };
                const loadedLibraryImages: string[] = [];

                // Reconstruct assets
                newAssetState.characters = await Promise.all(projectData.characters.map(async (c) => {
                    const file = c.file ? base64ToFile(c.file.data, c.file.name, c.file.type) : null;
                    const previewUrl = file ? URL.createObjectURL(file) : null;
                    if (previewUrl) loadedLibraryImages.push(previewUrl);
                    return { id: c.id, isSelected: c.isSelected, file, previewUrl };
                }));

                const contextFile = projectData.context.file ? base64ToFile(projectData.context.file.data, projectData.context.file.name, projectData.context.file.type) : null;
                const contextPreviewUrl = contextFile ? URL.createObjectURL(contextFile) : null;
                if (contextPreviewUrl) loadedLibraryImages.push(contextPreviewUrl);
                newAssetState.context = { file: contextFile, previewUrl: contextPreviewUrl, use: projectData.context.use };

                const genCharFile = projectData.generatedCharacter.file ? base64ToFile(projectData.generatedCharacter.file.data, projectData.generatedCharacter.file.name, projectData.generatedCharacter.file.type) : null;
                const genCharPreviewUrl = genCharFile ? URL.createObjectURL(genCharFile) : null;
                newAssetState.generatedCharacter = { file: genCharFile, previewUrl: genCharPreviewUrl };
                
                // Use explicit type to avoid inference issues
                // Use any type to prevent 'Property does not exist on type unknown' errors in some TS configurations
                newAssetState.generatedImages = await Promise.all(projectData.generatedImages.map(async (imgData: { file: SerializableFile }) => {
                    const file = base64ToFile(imgData.file.data, imgData.file.name, imgData.file.type);
                    const previewUrl = URL.createObjectURL(file);
                    if (previewUrl) loadedLibraryImages.push(previewUrl);
                    return { file, previewUrl };
                }));
                
                const newSceneImages: Record<number, GeneratedImage | null> = {};
                if (projectData.masterScriptSceneImages) {
                    await Promise.all(projectData.masterScriptSceneImages.map(async (sceneImgData: { sceneIndex: number; file: SerializableFile }) => {
                        const file = base64ToFile(sceneImgData.file.data, sceneImgData.file.name, sceneImgData.file.type);
                        const previewUrl = URL.createObjectURL(file);
                        if (previewUrl) loadedLibraryImages.push(previewUrl);
                        newSceneImages[sceneImgData.sceneIndex] = { file, previewUrl };
                    }));
                }


                // Set all states from loaded project
                setPrompt(projectData.prompt);
                setNegativePrompt(projectData.negativePrompt);
                setContextPrompt(projectData.contextPrompt);
                setCharacterGenPrompt(projectData.characterGenPrompt);
                setCharacterGenAspectRatio(projectData.characterGenAspectRatio);
                setContextGenAspectRatio(projectData.contextGenAspectRatio);
                setAspectRatio(projectData.aspectRatio);
                setMasterScriptInput(projectData.masterScriptInput);
                setGeneratedMasterScript(projectData.generatedMasterScript);
                setMasterScriptVeo3Prompts(projectData.masterScriptVeo3Prompts || {});
                setProjectName(projectData.projectName || 'Dự án chưa có tên');

                // Load Master Script Presets
                setMasterAspectRatio(projectData.masterAspectRatio || '16:9');
                setMasterDialogue(projectData.masterDialogue || 'no');
                setMasterDialogueLanguage(projectData.masterDialogueLanguage || 'vietnamese');
                setMasterDurationPreset(projectData.masterDurationPreset || '15s');
                setMasterCustomDuration(projectData.masterCustomDuration || '');
                setMasterMoodPreset(projectData.masterMoodPreset || 'Hài hước');
                setMasterCustomMood(projectData.masterCustomMood || '');
                setMasterStylePreset(projectData.masterStylePreset || 'pixar_style_3d');
                setMasterImageSavePreset(projectData.masterImageSavePreset || 'byProject');
                setMasterAutomationPreset(projectData.masterAutomationPreset || 'withVeo');
                
                // Load Viral Video State
                setViralVideoAnalyzed(projectData.viralVideoAnalyzed || false);
                setViralContentStrategy(projectData.viralContentStrategy || '100%');
                setViralTimingStrategy(projectData.viralTimingStrategy || '8s');
                setViralVideoAnalysis(projectData.viralVideoAnalysis || '');
                if (projectData.viralVideoFile) {
                    const videoFile = base64ToFile(projectData.viralVideoFile.data, projectData.viralVideoFile.name, projectData.viralVideoFile.type);
                    setViralVideo({ file: videoFile, previewUrl: URL.createObjectURL(videoFile) });
                } else {
                    setViralVideo(null);
                }

                setAssetState(newAssetState);
                setMasterScriptSceneImages(newSceneImages);
                setLibraryImages(Array.from(new Set(loadedLibraryImages)));

            } catch (err) {
                console.error("Failed to load project", err);
                setError(err instanceof Error ? `Lỗi tải dự án: ${err.message}` : "Đã xảy ra lỗi không xác định khi tải dự án.");
            } finally {
                setIsProjectLoading(false);
                // Reset input to allow loading the same file again
                if (e.target) e.target.value = '';
            }
        };
        reader.onerror = () => {
            setError("Không thể đọc tệp dự án.");
            setIsProjectLoading(false);
        };
        reader.readAsText(file);
    };

    const handleNewProject = useCallback(async () => {
        if (window.confirm('Bạn có chắc chắn muốn tạo dự án mới không? Mọi dữ liệu của dự án hiện tại sẽ bị xóa vĩnh viễn.')) {
            // Cancel any pending save operation.
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
                saveTimeoutRef.current = null;
            }

            try {
                // Clear the underlying persistent storage completely.
                await clearDB();
            } catch (e) {
                console.error("Failed to clear database, resetting state anyway.", e);
                setError("Không thể xóa dữ liệu dự án cũ, nhưng đã tạo dự án mới trong phiên này.");
            }

            // Reset all state hooks to their initial values
            setAssetState(initialAssetState, true); // true to replace history
            setPrompt('');
            setNegativePrompt('');
            setContextPrompt('');
            setCharacterGenPrompt('');
            setCharacterGenAspectRatio('1:1');
            setContextGenAspectRatio('16:9');
            setLastGeneratedContextUrl(null);
            setAspectRatio('16:9');
            setError(null);
            setPreviewImage(null);
            setLastUsedCharacters([]);
            
            setMasterScriptInput('');
            setGeneratedMasterScript('');
            setIsGeneratingMasterScript(false);
            setMasterScriptError(null);
            setMasterScriptSceneImages({});
            setMasterScriptVeo3Prompts({});
            setProjectName('Dự án chưa có tên');

            // Reset Master Script Presets
            setMasterAspectRatio('16:9');
            setMasterDialogue('no');
            setMasterDialogueLanguage('vietnamese');
            setMasterDurationPreset('15s');
            setMasterCustomDuration('');
            setMasterMoodPreset('Hài hước');
            setMasterCustomMood('');
            setMasterStylePreset('pixar_style_3d');
            setMasterImageSavePreset('byProject');
            setMasterAutomationPreset('withVeo');
            
            // Reset viral video state
            setViralVideo(null);
            setViralVideoAnalyzed(false);
            setViralContentStrategy('100%');
            setViralTimingStrategy('8s');
            setViralVideoAnalysis('');


            // Also reset the image library
            setLibraryImages([]);

            // The automatic save effect will now trigger with the fresh, empty state.
        }
    }, [
        setAssetState,
    ]);

    const handleSaveApiKeys = () => {
        localStorage.setItem('geminiApiKeys', apiKeysInput);
        const keysArray = apiKeysInput.split('\n').map(k => k.trim()).filter(Boolean);
        if (keysArray.length > 0) {
            setApiKeys(keysArray);
        }
        setIsApiModalOpen(false);
    };

    const handleViralVideoUpload = useCallback((file: File) => {
        const previewUrl = URL.createObjectURL(file);
        setViralVideo({ file, previewUrl });
        setViralVideoAnalyzed(false);
        setViralVideoAnalysis('');
    }, []);

    const handleAnalyzeVideo = useCallback(async () => {
        if (!viralVideo) {
            setError('Vui lòng tải video lên trước.');
            return;
        }
        setIsAnalyzingVideo(true);
        setError(null);
        try {
            const result = await analyzeVideoForPresets(viralVideo.file);
            const { detailedAnalysis, ...presets } = result;
            
            // Apply presets
            if (presets.aspectRatio && ['1:1', '3:4', '4:3', '9:16', '16:9'].includes(presets.aspectRatio)) {
                setMasterAspectRatio(presets.aspectRatio);
            }
            if (presets.dialogue) {
                setMasterDialogue(presets.dialogue === 'yes' ? 'yes' : 'no');
            }
            if (presets.style) {
                setMasterStylePreset(presets.style);
            }
            if(presets.mood) {
                setMasterMoodPreset(presets.mood);
            }
            if (presets.duration) {
                const duration = parseInt(presets.duration, 10);
                if (!isNaN(duration)) {
                    let matchedPreset = false;
                    // Check against existing presets
                    if (duration === 15) { setMasterDurationPreset('15s'); matchedPreset = true; }
                    else if (duration === 30) { setMasterDurationPreset('30s'); matchedPreset = true; }
                    else if (duration === 60) { setMasterDurationPreset('1m'); matchedPreset = true; }
                    else if (duration === 90) { setMasterDurationPreset('1.5m'); matchedPreset = true; }
                    else if (duration === 120) { setMasterDurationPreset('2m'); matchedPreset = true; }
                    else if (duration === 180) { setMasterDurationPreset('3m'); matchedPreset = true; }
        
                    // If no exact match, use custom
                    if (!matchedPreset) {
                        setMasterDurationPreset('custom');
                        setMasterCustomDuration(String(duration));
                    } else {
                         setMasterCustomDuration(''); // Clear custom if a preset is matched
                    }
                }
            }
            
            setViralVideoAnalyzed(true);
            setViralVideoAnalysis(detailedAnalysis);

        } catch (e) {
            const message = e instanceof Error ? e.message : 'Không thể phân tích video.';
            setError(message);
            // Also set it in the master script error field if we are on that tab
            setMasterScriptError(message);
        } finally {
            setIsAnalyzingVideo(false);
        }
    }, [viralVideo]);

    const handleDeleteViralVideo = useCallback(() => {
        if (viralVideo?.previewUrl) {
            URL.revokeObjectURL(viralVideo.previewUrl);
        }
        setViralVideo(null);
        setViralVideoAnalyzed(false);
        setViralVideoAnalysis('');
    }, [viralVideo]);

    const headerButtonClasses = "p-2 bg-[var(--background-secondary)] rounded-full text-[var(--text-accent)] border border-[var(--border-accent)] hover:bg-[var(--background-tertiary)] hover:border-[var(--accent-primary-hover)] transition-colors";
    const disabledHeaderButtonClasses = "disabled:opacity-50 disabled:cursor-not-allowed disabled:border-[var(--border-primary)] disabled:text-[var(--text-secondary)]";

    if (!isLoaded || isProjectLoading || trialStatus === 'loading') {
        return (
            <div className="min-h-screen bg-[var(--background-primary)] text-[var(--text-primary)] flex flex-col items-center justify-center p-4">
                <div className="flex items-center">
                    <SpinnerIcon />
                    <p className="ml-4 text-lg text-[var(--text-secondary)]">{isProjectLoading ? 'Đang tải dự án...' : 'Đang tải dữ liệu của bạn...'}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[var(--background-primary)] text-[var(--text-primary)] flex flex-col p-4 font-sans transition-colors duration-300 relative pt-16">
             {/* Progress Bar for Active Trial */}
             {trialStatus === 'active' && !isPremium && <TrialProgressBar remainingMinutes={remainingMinutes} />}

             {/* Trial Overlays */}
            {trialStatus === 'idle' && !isPremium && (
                <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 text-center">
                    <div className="bg-[var(--background-secondary)] border border-[var(--border-accent)] p-8 rounded-xl shadow-2xl max-w-lg w-full">
                        <h2 className="text-3xl font-cinzel font-bold text-[var(--text-accent)] mb-6">TB MASTER VIDEO AI</h2>
                         <p className="text-[var(--text-primary)] mb-2 font-semibold">Bản quyền App này thuộc về:</p>
                        <div className="flex flex-col items-center gap-2 mb-8">
                            <p className="text-[var(--text-accent)] text-lg font-bold">{CREATOR_INFO_LINE_1}</p>
                            <p className="text-[var(--text-accent)] text-lg font-bold">{CREATOR_INFO_LINE_2}</p>
                             <a href={AUTHOR_FB_LINK} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-blue-500 hover:text-blue-400 font-bold mt-2 transition-colors">
                                <FacebookIcon className="h-6 w-6" /> Facebook tác giả
                            </a>
                        </div>
                        <button 
                            onClick={handleStartTrial}
                            className="w-full bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] text-white font-bold py-4 px-6 rounded-lg hover:from-[var(--cta-gradient-from-hover)] hover:to-[var(--cta-gradient-to-hover)] transition-all duration-300 transform hover:scale-105 shadow-lg text-lg uppercase tracking-wider"
                        >
                            Kích hoạt dùng thử 120 phút
                        </button>
                    </div>
                </div>
            )}

            {trialStatus === 'activating' && (
                <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 text-center">
                    <div className="bg-[var(--background-secondary)] border border-[var(--border-accent)] p-8 rounded-xl shadow-2xl max-w-lg w-full">
                         <div className="mb-6">
                             <SpinnerIcon />
                         </div>
                        <h3 className="text-xl font-bold text-[var(--text-accent)] mb-4">Đang kích hoạt... ({trialCountdown}s)</h3>
                         <p className="text-[var(--text-primary)] mb-4">
                             Bạn được phép dùng App trong vòng 120 phút, sau thời gian sử dụng, app sẽ tự động khóa. Liên hệ người tạo app để được mở khóa vĩnh viễn.
                         </p>
                         <div className="bg-[var(--background-tertiary)] p-4 rounded-lg border border-[var(--border-primary)] flex flex-col items-center">
                            <p className="text-sm text-[var(--text-secondary)] mb-1">Thông tin người tạo app:</p>
                             <p className="text-[var(--text-accent)] font-bold">{CREATOR_INFO_LINE_1}<br/>{CREATOR_INFO_LINE_2}</p>
                             <a href={AUTHOR_FB_LINK} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-blue-500 hover:text-blue-400 font-bold mt-2 transition-colors text-sm">
                                <FacebookIcon className="h-5 w-5" /> Liên hệ Facebook
                            </a>
                         </div>
                    </div>
                </div>
            )}

            {trialStatus === 'checking_firebase' && (
                <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 text-center">
                    <div className="bg-[var(--background-secondary)] border border-[var(--border-accent)] p-8 rounded-xl shadow-2xl max-w-lg w-full">
                         <div className="mb-6">
                             <SpinnerIcon />
                         </div>
                        <h3 className="text-xl font-bold text-[var(--text-accent)] mb-4">Đang kiểm tra bảo mật...</h3>
                    </div>
                </div>
            )}

            {trialStatus === 'expired' && (
                <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4 text-center">
                     <div className="bg-[var(--background-secondary)] border border-red-800 p-8 rounded-xl shadow-2xl max-w-lg w-full relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-2 bg-red-600"></div>
                        <LockIcon />
                         <h2 className="text-3xl font-bold text-red-500 mb-6 mt-4">HẾT THỜI GIAN DÙNG THỬ</h2>
                        <p className="text-[var(--text-primary)] text-lg mb-8">
                            Thời gian dùng thử đã hết. Vui lòng liên hệ tác giả để tiếp tục sử dụng.
                        </p>
                        <div className="bg-[var(--background-tertiary)] p-6 rounded-lg border border-[var(--border-primary)] flex flex-col items-center">
                            <p className="text-[var(--text-secondary)] mb-2">Thông tin liên hệ mua app:</p>
                             <p className="text-[var(--text-accent)] text-xl font-bold mb-1">Mạnh Hùng</p>
                             <p className="text-[var(--text-primary)] text-lg mb-2">Zalo/SĐT: 0901 333 929</p>
                             <a href={AUTHOR_FB_LINK} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-blue-500 hover:text-blue-400 font-bold transition-colors text-lg">
                                <FacebookIcon className="h-6 w-6" /> Facebook: Thiên Bình
                            </a>
                         </div>
                    </div>
                </div>
            )}

            <header className="flex flex-col gap-4 mb-6 max-w-7xl w-full mx-auto">
                <div className="flex justify-between items-center">
                    <div id="creator-info" className="text-left text-xs text-[var(--text-secondary)]">
                        <p>{CREATOR_INFO_LINE_1}</p>
                        <p>{CREATOR_INFO_LINE_2}</p>
                    </div>
                    <div className="flex items-center gap-3 justify-end">
                        <input
                            type="file"
                            ref={loadProjectInputRef}
                            onChange={handleLoadProject}
                            accept=".tbmap,application/json"
                            className="hidden"
                        />
                        <button onClick={handleSaveProject} className={headerButtonClasses} title="Lưu dự án">
                            <SaveProjectIcon />
                        </button>
                        <button onClick={() => loadProjectInputRef.current?.click()} className={headerButtonClasses} title="Tải dự án">
                            <LoadProjectIcon />
                        </button>
                        <button onClick={handleNewProject} className={headerButtonClasses} title="Tạo dự án mới (Reset)">
                            <ResetIcon />
                        </button>
                        <button onClick={undo} disabled={!canUndo} className={`${headerButtonClasses} ${disabledHeaderButtonClasses}`} title="Hoàn tác">
                            <UndoIcon />
                        </button>
                        <button onClick={redo} disabled={!canRedo} className={`${headerButtonClasses} ${disabledHeaderButtonClasses}`} title="Làm lại">
                            <RedoIcon />
                        </button>
                        <button onClick={() => setIsApiModalOpen(true)} className={headerButtonClasses} title="Cài đặt API Key">
                        <KeyIcon />
                        </button>
						{!isPremium && (
    <button 
        onClick={() => setShowPremiumModal(true)} 
        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-500 to-amber-600 text-white font-bold rounded-lg hover:from-yellow-600 hover:to-amber-700 transition-all shadow-lg"
        title="Kích hoạt Premium"
    >
        <KeyIcon />
        <span>Premium</span>
    </button>
)}

{isPremium && (
    <div className="px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold rounded-lg flex items-center gap-2 shadow-lg">
        <span>⭐ Premium Vĩnh Viễn</span>
        <span className="ml-2 px-2 py-1 bg-white/20 rounded text-xs">
            License Active
        </span>
    </div>
)}
                        <button onClick={toggleTheme} className={headerButtonClasses} title="Đổi giao diện">
                        {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
                        </button>
                    </div>
                </div>
                <div className="text-center">
                    <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] font-cinzel whitespace-nowrap">
                        TB MASTER VIDEO AI
                    </h1>
                    <div className="flex items-center justify-center gap-6 mt-4">
                        <LogoVideoIcon className="text-[var(--text-accent)] w-12 h-12 flex-shrink-0" />
                        <div className="flex-grow bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] rounded-md flex items-center justify-center h-12 px-4">
                            <p className="text-[var(--text-on-accent)] font-anton uppercase text-xl tracking-widest whitespace-nowrap">SÁNG TẠO VÀ ĐỒNG NHẤT NHÂN VẬT CHO VIDEO CỦA BẠN</p>
                        </div>
                        <TrendingUpIcon className="text-[var(--text-accent)] w-12 h-12 flex-shrink-0" />
                    </div>
                </div>
            </header>

            <div className="flex justify-center border-b border-[var(--border-primary)] mb-6 max-w-7xl w-full mx-auto">
                <button
                    onClick={() => setActiveTab('imageGenerator')}
                    className={`flex items-center gap-2 px-6 py-3 text-lg font-semibold transition-colors duration-200 border-b-2 ${
                        activeTab === 'imageGenerator'
                            ? 'text-[var(--text-accent)] border-[var(--border-accent)]'
                            : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                    }`}
                >
                    <PhotoIcon />
                    Tạo ảnh
                </button>
                <button
                    onClick={() => setActiveTab('copyVideoViral')}
                    className={`flex items-center gap-2 px-6 py-3 text-lg font-semibold transition-colors duration-200 border-b-2 ${
                        activeTab === 'copyVideoViral'
                            ? 'text-[var(--text-accent)] border-[var(--border-accent)]'
                            : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                    }`}
                >
                    <VideoIcon />
                    Copy Video Viral
                </button>
                <button
                    onClick={() => setActiveTab('scenarioMaster')}
                    className={`flex items-center gap-2 px-6 py-3 text-lg font-semibold transition-colors duration-200 border-b-2 ${
                        activeTab === 'scenarioMaster'
                            ? 'text-[var(--text-accent)] border-[var(--border-accent)]'
                            : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                    }`}
                >
                    <DocumentTextIcon />
                    Kịch bản Master
                </button>
            </div>

            <main className="flex-grow flex flex-col gap-8 max-w-7xl w-full mx-auto">
                {activeTab === 'imageGenerator' && (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <ControlPanel
                                characters={characters}
                                context={context}
                                prompt={prompt}
                                negativePrompt={negativePrompt}
                                contextPrompt={contextPrompt}
                                aspectRatio={aspectRatio}
                                isLoading={isLoading}
                                isGeneratingContext={isGeneratingContext}
                                onCharacterImageUpload={handleCharacterImageUpload}
                                onCharacterImageRemove={handleCharacterImageRemove}
                                onCharacterSelect={handleCharacterSelect}
                                onContextImageUpload={handleContextImageUpload}
                                onContextUseToggle={handleContextUseToggle}
                                onPromptChange={setPrompt}
                                onNegativePromptChange={setNegativePrompt}
                                onContextPromptChange={setContextPrompt}
                                onAspectRatioChange={setAspectRatio}
                                onGenerate={handleGenerate}
                                onGenerateContext={handleGenerateContext}
                                onCharacterOrderChange={handleCharacterOrderChange}
                                // Character generation
                                characterGenPrompt={characterGenPrompt}
                                characterGenAspectRatio={characterGenAspectRatio}
                                generatedCharacter={generatedCharacter}
                                isGeneratingCharacter={isGeneratingCharacter}
                                onCharacterGenPromptChange={setCharacterGenPrompt}
                                onCharacterGenAspectRatioChange={setCharacterGenAspectRatio}
                                onGenerateCharacter={handleGenerateCharacter}
                                onAssignCharacter={handleAssignCharacter}
                                onOpenEditModal={handleOpenEditModal}
                                onPreview={setPreviewImage}
                                // Context generation
                                contextGenAspectRatio={contextGenAspectRatio}
                                onContextGenAspectRatioChange={setContextGenAspectRatio}
                                lastGeneratedContextUrl={lastGeneratedContextUrl}
                            />
                            <ResultsPanel
                                images={generatedImages}
                                isLoading={isLoading}
                                error={error}
                                onPreview={setPreviewImage}
                                onOpenEditModal={handleOpenEditModalForResult}
                                onUploadToResults={handleUploadToResults}
                            />
                        </div>
                        <ImageLibraryPanel images={libraryImages} onPreview={setPreviewImage} />
                    </>
                )}
                 {activeTab === 'copyVideoViral' && (
                    <CopyVideoViralPanel
                        viralVideo={viralVideo}
                        isAnalyzing={isAnalyzingVideo}
                        error={error}
                        analysis={viralVideoAnalysis}
                        onUpload={handleViralVideoUpload}
                        onAnalyze={handleAnalyzeVideo}
                        onDelete={handleDeleteViralVideo}
                    />
                )}
                {activeTab === 'scenarioMaster' && (
                    <ScenarioMasterPanel
                        userInput={masterScriptInput}
                        onUserInputCange={setMasterScriptInput}
                        generatedScript={generatedMasterScript}
                        onGeneratedScriptChange={handleMasterScriptChange}
                        isLoading={isGeneratingMasterScript}
                        onIsLoadingChange={setIsGeneratingMasterScript}
                        error={masterScriptError}
                        onErrorChange={setMasterScriptError}
                        characters={characters}
                        onGenerateCharacter={handleGenerateCharacterFromMasterScript}
                        generatingCharacterIds={generatingMasterCharacterIds}
                        sceneImages={masterScriptSceneImages}
                        generatingSceneIndex={generatingSceneIndex}
                        onGenerateSceneImage={handleGenerateSceneImage}
                        onGenerateSceneImageAutomated={handleGenerateSceneImageAutomated}
                        onOpenEditModalForScene={handleOpenEditModalForScene}
                        onPreview={setPreviewImage}
                        projectName={projectName}
                        onProjectNameChange={setProjectName}
                        onNewProject={handleNewProject}
                        veo3Prompts={masterScriptVeo3Prompts}
                        onVeo3PromptsChange={setMasterScriptVeo3Prompts}
                        // Master Script Presets
                        masterAspectRatio={masterAspectRatio}
                        onMasterAspectRatioChange={setMasterAspectRatio}
                        masterDialogue={masterDialogue}
                        onMasterDialogueChange={setMasterDialogue}
                        masterDialogueLanguage={masterDialogueLanguage}
                        onMasterDialogueLanguageChange={setMasterDialogueLanguage}
                        masterDurationPreset={masterDurationPreset}
                        onMasterDurationPresetChange={setMasterDurationPreset}
                        masterCustomDuration={masterCustomDuration}
                        onMasterCustomDurationChange={setMasterCustomDuration}
                        masterMoodPreset={masterMoodPreset}
                        onMasterMoodPresetChange={setMasterMoodPreset}
                        masterCustomMood={masterCustomMood}
                        onMasterCustomMoodChange={setMasterCustomMood}
                        masterStylePreset={masterStylePreset}
                        onMasterStylePresetChange={setMasterStylePreset}
                        masterImageSavePreset={masterImageSavePreset}
                        onMasterImageSavePresetChange={setMasterImageSavePreset}
                        masterAutomationPreset={masterAutomationPreset}
                        onMasterAutomationPresetChange={setMasterAutomationPreset}
                        // Viral Video Props
                        viralVideo={viralVideo}
                        viralVideoAnalyzed={viralVideoAnalyzed}
                        viralContentStrategy={viralContentStrategy}
                        onViralContentStrategyChange={setViralContentStrategy}
                        viralTimingStrategy={viralTimingStrategy}
                        onViralTimingStrategyChange={setViralTimingStrategy}
                    />
                )}
            </main>
            {previewImage && (
                <div 
                    className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
                    onClick={() => setPreviewImage(null)}
                >
                    <img src={previewImage} alt="Preview" className="max-w-full max-h-full rounded-lg shadow-2xl" onClick={(e) => e.stopPropagation()}/>
                </div>
            )}
            {editingState && modalImage && (
                <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
                    <div className="bg-[var(--background-secondary)] rounded-lg shadow-2xl p-6 w-full max-w-2xl flex flex-col gap-4 max-h-[90vh]">
                        <div className="flex justify-between items-center">
                            <h2 className="text-2xl font-bold text-[var(--text-accent)]">Chỉnh sửa ảnh bằng AI</h2>
                            <button onClick={handleCloseEditModal} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                <CloseIcon />
                            </button>
                        </div>
                        <div className="flex-grow flex flex-col md:flex-row gap-4 overflow-y-auto">
                           <div className="md:w-1/2 flex-shrink-0">
                             <img src={modalImage.previewUrl} alt="Editing preview" className="w-full h-auto object-contain rounded-md" />
                           </div>
                           <div className="md:w-1/2 flex flex-col gap-3">
                                <label htmlFor="edit-prompt" className="text-[var(--text-primary)] font-semibold">Mô tả chỉnh sửa:</label>
                                <textarea
                                    id="edit-prompt"
                                    value={editPrompt}
                                    onChange={(e) => setEditPrompt(e.target.value)}
                                    placeholder="VD: Thêm một chiếc mũ màu đỏ cho nhân vật, thay đổi nền thành bãi biển..."
                                    className="w-full flex-grow p-3 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)]"
                                    rows={6}
                                />
                           </div>
                        </div>
                        <div className="flex justify-between items-center pt-4 border-t border-[var(--border-primary)]">
                             <div className="flex-grow">
                                {error && <p className="text-sm text-[var(--danger-text)] mr-4">{error}</p>}
                             </div>
                             <div className="flex items-center gap-3">
                                 <button onClick={handleCloseEditModal} className="px-4 py-2 bg-[var(--background-interactive)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--background-interactive-hover)] transition-colors">
                                    Hủy
                                 </button>
                                 <div className="flex items-center gap-2">
                                    <button onClick={undoModalImage} disabled={!canUndoModal} className="p-2 bg-[var(--background-interactive)] rounded-full text-[var(--text-primary)] hover:bg-[var(--background-interactive-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors" title="Hoàn tác chỉnh sửa">
                                        <UndoIcon />
                                    </button>
                                    <button onClick={redoModalImage} disabled={!canRedoModal} className="p-2 bg-[var(--background-interactive)] rounded-full text-[var(--text-primary)] hover:bg-[var(--background-interactive-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors" title="Làm lại chỉnh sửa">
                                        <RedoIcon />
                                    </button>
                                </div>
                                 <button 
                                    onClick={handleConfirmEdit} 
                                    disabled={isEditing || !editPrompt.trim()}
                                    className="px-4 py-2 bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-bold rounded-lg hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                                >
                                    {isEditing ? <SpinnerIcon /> : null}
                                    {isEditing ? 'Đang áp dụng...' : 'Áp dụng sửa'}
                                 </button>
                                 <button 
                                    onClick={handleSaveChangesAndClose}
                                    className="px-4 py-2 bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] text-white font-bold rounded-lg hover:from-[var(--cta-gradient-from-hover)] hover:to-[var(--cta-gradient-to-hover)] transition-all duration-300"
                                >
                                    Lưu & Đóng
                                 </button>
                             </div>
                        </div>
                    </div>
                </div>
            )}
             {isApiModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
                    <div className="bg-[var(--background-secondary)] rounded-lg shadow-2xl p-6 w-full max-w-lg flex flex-col gap-4">
                        <div className="flex justify-between items-center">
                            <h2 className="text-2xl font-bold text-[var(--text-accent)]">Quản lý Gemini API Keys</h2>
                            <button onClick={() => setIsApiModalOpen(false)} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                <CloseIcon />
                            </button>
                        </div>
                        <div>
                            <label htmlFor="api-keys-input" className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                                Dán các API Key của bạn vào đây, mỗi key một dòng.
                            </label>
                            <textarea
                                id="api-keys-input"
                                value={apiKeysInput}
                                onChange={(e) => setApiKeysInput(e.target.value)}
                                placeholder="AIzaSy...
AIzaSy...
AIzaSy..."
                                className="w-full h-40 p-3 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md focus:ring-2 focus:ring-[var(--border-accent)] transition-all text-[var(--text-primary)] placeholder-[var(--text-secondary)] font-mono text-sm"
                                rows={8}
                            />
                            <p className="text-xs text-[var(--text-secondary)] mt-2">
    Ứng dụng sẽ tự động chuyển sang key tiếp theo nếu key hiện tại hết hạn ngạch hoặc gặp lỗi. Các key sẽ được lưu trong trình duyệt của bạn.
</p>

<div className="mt-3 p-4 bg-blue-900/30 border border-blue-700 rounded-lg space-y-2">
    <h3 className="font-bold text-blue-300 text-sm">🔑 Cơ chế hoạt động:</h3>
    <ol className="text-xs text-blue-200 space-y-1 ml-4 list-decimal">
        <li><strong>Bạn nhập keys riêng</strong> → App ưu tiên dùng keys của bạn</li>
        <li><strong>Bạn không nhập gì</strong> → App dùng key mặc định (có giới hạn)</li>
        <li><strong>Key mặc định lỗi</strong> → App sẽ nhắc bạn nhập key riêng</li>
    </ol>
    {isPremium && (
        <p className="text-xs text-green-300 mt-2 italic">
            ✅ Bạn có Premium: Dùng app vĩnh viễn, không giới hạn thời gian
        </p>
    )}
    {!isPremium && (
        <p className="text-xs text-amber-300 mt-2 italic">
            ⚠️ Bạn đang dùng thử: Còn {Math.floor(remainingMinutes)} phút
        </p>
    )}
</div>

<div className="mt-3 p-3 bg-green-900/30 border border-green-700 rounded-lg">
    <p className="text-xs text-green-300">
        <strong>💡 Mẹo:</strong> Gemini API Key miễn phí có giới hạn. 
        <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" 
           className="underline hover:text-green-200 ml-1">
            Tạo key miễn phí tại đây →
        </a>
    </p>
</div>
                        </div>
                        <div className="flex justify-end items-center gap-3 pt-4 border-t border-[var(--border-primary)]">
                            <button onClick={() => setIsApiModalOpen(false)} className="px-4 py-2 bg-[var(--background-interactive)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--background-interactive-hover)] transition-colors">
                                Hủy
                            </button>
                            <button onClick={handleSaveApiKeys} className="px-4 py-2 bg-gradient-to-r from-[var(--cta-gradient-from)] to-[var(--cta-gradient-to)] text-white font-bold rounded-lg hover:from-[var(--cta-gradient-from-hover)] hover:to-[var(--cta-gradient-to-hover)] transition-all duration-300">
                                Lưu khóa
                            </button>
                        </div>
                    </div>
                </div>
            )}
			{showPremiumModal && (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
        <div className="bg-[var(--background-secondary)] rounded-lg shadow-2xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold text-[var(--text-accent)]">🔑 Kích hoạt Premium</h2>
                <button onClick={() => setShowPremiumModal(false)} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    <CloseIcon />
                </button>
            </div>
            
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                        Nhập mã kích hoạt
                    </label>
                    <input
                        type="text"
                        value={premiumKeyInput}
                        onChange={(e) => setPremiumKeyInput(e.target.value)}
                        placeholder="TBM-XXXX-XXXX-XXXX-XXXX"
                        className="w-full p-3 bg-[var(--background-tertiary)] border border-[var(--border-primary)] rounded-md text-[var(--text-primary)] font-mono uppercase"
                        disabled={premiumActivating}
                    />
                </div>
                
                {premiumMessage && (
                    <div className={`p-3 rounded-lg ${premiumMessage.includes('thành công') ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400'}`}>
                        {premiumMessage}
                    </div>
                )}
                
                <button
                    onClick={handleActivatePremium}
                    disabled={premiumActivating || !premiumKeyInput.trim()}
                    className="w-full bg-gradient-to-r from-yellow-500 to-amber-600 text-white font-bold py-3 rounded-lg hover:from-yellow-600 hover:to-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                >
                    {premiumActivating ? (
                        <>
                            <SpinnerIcon />
                            <span>Đang kích hoạt...</span>
                        </>
                    ) : (
                        <span>⚡ Kích hoạt ngay</span>
                    )}
                </button>
            </div>
        </div>
    </div>
)}
        </div>
    );
};

export default App;
