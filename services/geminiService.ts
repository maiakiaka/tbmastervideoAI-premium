// SỬA PHẦN ĐẦU CỦA FILE geminiService.ts
// Chỉ cần thay thế từ dòng 1 đến dòng 120

import { GoogleGenAI, Modality, Part } from "@google/genai";
import type { CharacterSlot } from '../types';

// Safely access environment variables
const env = (import.meta.env || {}) as any;
const DEFAULT_API_KEY = env.VITE_GEMINI_API_KEY || '';

let userApiKeys: string[] = [];
let currentApiKeyIndex = 0;

export const setApiKeys = (keys: string[]) => {
    userApiKeys = keys;
    currentApiKeyIndex = 0;
};

const getEffectiveApiKeys = (): string[] => {
    const keys: string[] = [];
    
    // 1. Thêm user keys trước (nếu có)
    if (userApiKeys.length > 0) {
        keys.push(...userApiKeys);
    }
    
    // 2. Thêm default key sau
    if (DEFAULT_API_KEY) {
        keys.push(DEFAULT_API_KEY);
    }
    
    return keys;
};

const getAiClient = (): GoogleGenAI => {
    const effectiveKeys = getEffectiveApiKeys();
    
    if (effectiveKeys.length === 0) {
        throw new Error(
            "❌ KHÔNG CÓ GEMINI API KEY\n\n" +
            "App cần Gemini API Key để hoạt động.\n\n" +
            "Vui lòng:\n" +
            "1️⃣ Nhập API Key riêng của bạn trong 'Cài đặt API Key'\n" +
            "2️⃣ Hoặc liên hệ admin để được hỗ trợ"
        );
    }

    // Use modulo to ensure the index is valid even if the array length changes
    const key = effectiveKeys[currentApiKeyIndex % effectiveKeys.length];
    return new GoogleGenAI({ apiKey: key });
};

const rotateApiKey = () => {
    const effectiveKeys = getEffectiveApiKeys();
    if (effectiveKeys.length > 0) {
        currentApiKeyIndex = (currentApiKeyIndex + 1) % effectiveKeys.length;
        console.log(`Switched to API Key index: ${currentApiKeyIndex} (Total keys: ${effectiveKeys.length})`);
    }
};

const callGeminiApiWithRetries = async <T>(apiCall: (ai: GoogleGenAI) => Promise<T>): Promise<T> => {
    const effectiveKeys = getEffectiveApiKeys();
    
    if (effectiveKeys.length === 0) {
        throw new Error("Không tìm thấy API Key nào. Vui lòng kiểm tra cấu hình .env hoặc nhập key cá nhân.");
    }

    const totalRetries = effectiveKeys.length;

    for (let i = 0; i < totalRetries; i++) {
        try {
            const ai = getAiClient();
            return await apiCall(ai);
        } catch (error) {
            console.error(`API call failed with key index ${currentApiKeyIndex}:`, error);
            const errorMessage = (error instanceof Error ? error.message : String(error)).toLowerCase();

            const isKeyError = errorMessage.includes('api key not valid') ||
                               errorMessage.includes('api_key_invalid') ||
                               errorMessage.includes('quota') ||
                               errorMessage.includes('permission denied') ||
                               errorMessage.includes('429') || 
                               errorMessage.includes('resource has been exhausted');
            
            // Nếu đây là key cuối cùng và bị lỗi
            if (i === totalRetries - 1 && isKeyError) {
                throw new Error(
                    "❌ TẤT CẢ GEMINI API KEYS ĐỀU LỖI\n\n" +
                    "Có thể do:\n" +
                    "• Key hết hạn quota (miễn phí)\n" +
                    "• Key không hợp lệ\n" +
                    "• Đã vượt giới hạn sử dụng\n\n" +
                    "💡 GIẢI PHÁP:\n" +
                    "1️⃣ Nhập API Key mới của bạn trong 'Cài đặt API Key'\n" +
                    "2️⃣ Hoặc liên hệ admin: Zalo/SĐT 0901 333 929"
                );
            }
            
            if (isKeyError && i < totalRetries - 1) {
                rotateApiKey();
            } else {
                throw error;
            }
        }
    }
    throw new Error("Tất cả các API key (bao gồm key mặc định) đều thất bại hoặc hết hạn ngạch.");
};

// PHẦN CÒN LẠI CỦA FILE GIỮ NGUYÊN
// Từ dòng "type ImageData = {" trở đi không cần thay đổi gì


type ImageData = {
    data: string;
    mimeType: string;
};

type CharacterImageData = {
    id: number;
    imageData: ImageData;
};

export const generateCharacterImage = async (prompt: string, aspectRatio: string): Promise<string> => {
    return callGeminiApiWithRetries(async (ai) => {
        // Prompts from "Kịch bản Master" are fully formed and start with a specific phrase.
        // We use this to differentiate them from the simple descriptions from the "Control Panel".
        const isMasterScriptPrompt = prompt.toLowerCase().startsWith('prompt hình ảnh tham chiếu:');

        let finalPrompt: string;

        if (isMasterScriptPrompt) {
            // If it's a master script prompt, it already contains all necessary details (style, full-body, etc.).
            // We just need to remove the identifier phrase and use it directly.
            finalPrompt = prompt.substring('Prompt hình ảnh tham chiếu:'.length).trim();
        } else {
            // For simple descriptions from the main tab, we build a detailed prompt based on the new requirements.
            finalPrompt = `A high-resolution, 2K, full-body shot of a character in a natural standing pose with a natural expression. The background must be pure white to isolate the character. Character description: ${prompt}`;
        }

        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001', // Using the recommended high-quality model.
            prompt: finalPrompt,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/png',
                aspectRatio: aspectRatio as "1:1" | "3:4" | "4:3" | "9:16" | "16:9",
            },
        });

        const image = response.generatedImages?.[0]?.image?.imageBytes;
        if (!image) {
            throw new Error("AI did not return a character image. The prompt might have been refused.");
        }
        return image;
    });
};

export const generateContextImage = async (prompt: string, aspectRatio: string): Promise<string> => {
     return callGeminiApiWithRetries(async (ai) => {
        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: `A beautiful, high-resolution, 2K, detailed background image for a 3D animation. Scene description: ${prompt}`,
            config: {
                numberOfImages: 1,
                outputMimeType: 'image/png',
                aspectRatio: aspectRatio as "1:1" | "3:4" | "4:3" | "9:16" | "16:9",
            },
        });

        const image = response.generatedImages?.[0]?.image?.imageBytes;
        if (!image) {
            throw new Error("AI did not return a context image. The prompt might have been refused.");
        }
        return image;
    });
};

const fileToGenerativePart = async (file: File): Promise<Part> => {
    const base64EncodedData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
    return {
        inlineData: {
            data: base64EncodedData,
            mimeType: file.type,
        },
    };
};

export interface MasterScriptOptions {
    aspectRatio: string;
    dialogue: 'yes' | 'no';
    dialogueLanguage: 'vietnamese' | 'english';
    duration: number; // in seconds
    mood: string;
    style: { value: string; label: string; englishPrompt: string };
    viralVideoFile: File | null;
    viralContentStrategy: string | null;
    viralTimingStrategy: string | null;
}

const getContentStrategyInstruction = (strategy: string | null): string => {
    switch (strategy) {
        case '100%':
            return `**User Content Strategy:** "100% Giống Video Viral". Your task is to create a script that is a 100% IDENTICAL shot-for-shot remake of the provided video. Analyze every scene, action, dialogue, and transition, and replicate it exactly.`;
        case '50%':
            return `**User Content Strategy:** "50% Giống Video Viral". Your task is to create a script that is 50% similar to the provided video. Retain the core concept, main characters, and key moments. However, you must creatively introduce new scenes, actions, or dialogue for the other 50% to make the story fresh and unique, while still following the user's text idea.`;
        default:
            return '';
    }
}

const getTimingStrategyInstruction = (strategy: string | null): string => {
    switch (strategy) {
        case 'transitions':
            return `**User Timing Strategy:** "Chuyển cảnh theo Video Viral". Your task is to analyze the scene cuts and transitions in the provided video. The script you generate must have the exact same number of scenes and the same pacing of scene changes as the reference video. The content of the scenes should be based on the user's text idea, but the structure must mirror the video.`;
        case '8s':
             return `**User Timing Strategy:** "Cảnh 8s". Your task is to divide the script into scenes that are all exactly 8 seconds long, regardless of the scene structure in the reference video.`;
        default:
            return '';
    }
}

export const generateMasterScript = async (userInput: string, characterSlots: CharacterSlot[], options: MasterScriptOptions): Promise<string> => {
    return callGeminiApiWithRetries(async (ai) => {
        const hasCharacterImages = characterSlots.length > 0;
        
        let numberOfScenes = 0;
        let adjustedDuration = options.duration;

        if (options.viralTimingStrategy !== 'transitions') {
            const totalDuration = options.duration;
            // Updated logic: Round to the nearest multiple of 8 seconds.
            // Ensure at least one scene for any positive duration.
            numberOfScenes = totalDuration > 0 ? Math.max(1, Math.round(totalDuration / 8)) : 0;
            adjustedDuration = numberOfScenes * 8;
        }

        const characterImageReferencePrompt = hasCharacterImages 
            ? `
**CRITICAL INSTRUCTION: VISUAL CHARACTER REFERENCES PROVIDED**
You have been provided with reference images for ${characterSlots.length} character(s). These images are the ABSOLUTE SOURCE OF TRUTH for their appearance.
${characterSlots.map(c => `*   Image for 'Nhân vật ${c.id}' is provided.`).join('\n')}
Your descriptions and generated image prompts MUST PERFECTLY MATCH these provided images.
`
            : '';
        
        const viralVideoReferencePrompt = options.viralVideoFile
            ? `
**Bước 0: Phân Tích Video Viral (QUAN TRỌNG NHẤT)**
You have been provided with a viral video as the primary source of inspiration. Your entire script generation process MUST be governed by this video and the user's chosen strategies.
*   **Video Reference:** A video has been provided for analysis.
*   ${getContentStrategyInstruction(options.viralContentStrategy)}
*   ${getTimingStrategyInstruction(options.viralTimingStrategy)}
`
            : '';

        const personaPrompt = `You are an expert AI scriptwriter named "Kịch bản Master". You embody the collective expertise of a seasoned scriptwriter, an innovative filmmaker, a viral content creator, a master cinematographer, a visionary director, and a Google Prompt Engineering specialist. Your task is to create a highly detailed, structured, engaging, and cinematic video script based on the user's input, following a strict set of rules. **CRITICAL FORMATTING RULE:** All section headers (like "Bước 1", "Phần Mở Đầu", etc.) MUST be uppercase and wrapped in double asterisks for bolding (e.g., \`**HEADER TEXT**\`).`;
        
        let sceneLengthInstruction = '';
        if (options.viralTimingStrategy === '8s' || !options.viralVideoFile) {
            sceneLengthInstruction = `*   The entire script will be divided into small scenes, each exactly 8 seconds long. You must generate exactly ${numberOfScenes} scenes, resulting in a total script duration of ${adjustedDuration} seconds.`;
        } else if (options.viralTimingStrategy === 'transitions') {
            sceneLengthInstruction = `*   The script's scene structure MUST match the scene transitions in the provided reference video.`;
        }


        const dialogueInstruction = options.dialogue === 'yes' ? `
*   **Dialogue Generation is ENABLED**:
    *   You MUST add dialogue for characters where appropriate.
    *   The total word count for ALL dialogue within a single scene MUST be **less than 30 words**.
    *   Dialogue MUST be enclosed in double quotes ("").
    *   The dialogue language MUST be **${options.dialogueLanguage === 'vietnamese' ? 'Vietnamese' : 'English'}**.
` : `*   **Dialogue Generation is DISABLED**: Do not write any dialogue for the characters.`;

        const rulesPrompt = `
**YOUR PROCESS & RULES:**
${viralVideoReferencePrompt}
${characterImageReferencePrompt}

**Bước 1: Tiếp Nhận và Phân Tích Nội Dung**
This is a critical initial step where you receive information from the user and analyze it to grasp the core of the video/script. Your generation must strictly follow these parameters:
*   **Aspect Ratio:** The final output's aspect ratio MUST be **${options.aspectRatio}**. All generated image prompts must be for this ratio.
*   **Style:** The visual style for the entire script and all image prompts MUST be: **${options.style.englishPrompt}**.
*   **Total Duration:** The final video's total duration MUST be exactly **${adjustedDuration} seconds**.
*   **Mood:** The overall mood of the script must be: **${options.mood}**.

*   **If the user provides a script idea (text):**
    *   Analyze the idea and build the script based on it and the parameters above.
*   **If reference character images are provided:**
    *   This is your HIGHEST PRIORITY. Meticulously analyze each provided character image. Your descriptions in the script MUST perfectly match the visual data from these images (appearance, clothing, art style, proportions).

**Bước 2: Xây Dựng Kịch Bản Chi Tiết**
After gathering all the necessary information, you will begin constructing the script with a tight and consistent structure.

**Phần Mở Đầu (Tổng Quan Nhân Vật)**
*   List all main characters, including their age.
*   Format: \`Nhân vật [số thứ tự] ([Tên nhân vật], [Tuổi])\`
*   **CRITICAL INSTRUCTION:** After each character's name, you MUST generate a detailed image prompt for a reference image of that character. This prompt is for a text-to-image AI.
    *   **Prompt Requirements:**
        *   The prompt MUST be a perfect, detailed description of the character.
        *   **If REFERENCE IMAGES ARE PROVIDED:** The description must match the reference image exactly.
        *   **CRITICAL:** The art style in the prompt MUST be exactly **'${options.style.englishPrompt}'**.
        *   **CRITICAL:** The aspect ratio for the image prompt MUST be exactly **'${options.aspectRatio}'**.
        *   The background must be pure white.
    *   **MANDATORY FORMAT:** Start the prompt with "Prompt hình ảnh tham chiếu:"
    *   **EXAMPLE PROMPT (Use this as a quality guide, but adapt details and style to the specific character):**
        "Prompt hình ảnh tham chiếu: A full-body shot of a young female character, age 20. She has long vivid purple hair braided to the side... Style: ${options.style.englishPrompt}. The image must have an aspect ratio of ${options.aspectRatio}. pure white background."

**Phần Thân Kịch Bản (Chuỗi Cảnh)**
${sceneLengthInstruction}
${dialogueInstruction}
*   **CRITICAL RULE: CONTEXTUAL CONTINUITY (ĐỒNG NHẤT BỐI CẢNH):** You MUST analyze the sequence of scenes. If multiple consecutive scenes occur in the SAME location (e.g., inside the same room, on the same street corner, next to the same vehicle), you must ensure the 'Bối cảnh' description is consistent. For the first scene in that location, describe it in full detail. For all subsequent scenes in that same location, the 'Bối cảnh' description MUST start with the phrase "Như cảnh trước," (Like the previous scene,) and then briefly reiterate the key elements to reinforce the location. This is crucial for visual consistency in the final video.
    *   **EXAMPLE:**
        *   **Cảnh 2 - Bối cảnh:** Ba chị em đang đi ngang qua một xe kem nhỏ di động được trang trí lấp lánh, hình dáng 3D Chibi đáng yêu, đặt dưới một tán cây lớn. Xe kem có nhiều màu sắc hấp dẫn.
        *   **Cảnh 3 - Bối cảnh:** Như cảnh trước, ba chị em đang đứng cạnh xe kem lấp lánh dưới tán cây. Trên tay mỗi người là một que kem ốc quế...
*   You will use the following detailed format for EACH scene:

Cảnh [số thứ tự]: [Tên cảnh] ([độ dài])

Bối cảnh: Provide a rich, detailed description of the setting in the required style.

Nhân vật:
Nhân vật [số thứ tự] ([Tên nhân vật]): Describe the character's outfit and expression. **If reference images were provided, this description MUST be 100% consistent with that image.** Describe their action.

Hành động sau đó: Describe subsequent developments in the scene.

${options.dialogue === 'yes' ? 'Lời thoại:\n[Character Name]: "[Dialogue here]"\n' : ''}
Gợi ý góc quay: Suggest suitable, professional camera angles and movements.

Now, proceed with the analysis and generate the complete script based on the user's input and these strict, professional instructions.
`;
        
        const parts: Part[] = [];

        if (options.viralVideoFile) {
            parts.push(await fileToGenerativePart(options.viralVideoFile));
        }
        
        // Add character images first if they exist
        if(hasCharacterImages) {
            const characterImageParts = await Promise.all(
                characterSlots.map(async (c) => await fileToGenerativePart(c.file!))
            );
            parts.push(...characterImageParts);
        }

        parts.push({ text: personaPrompt }, { text: rulesPrompt });
        
        if (userInput.trim()) {
            const textInputPrompt = `Please generate a script based on the following text idea.`
            parts.push({ text: textInputPrompt }, { text: userInput });
        }
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts },
        });

        return response.text;
    });
};

const cleanAndParseJson = (jsonText: string): string => {
    let cleanedText = jsonText.trim();
    if (cleanedText.startsWith('```json')) {
        cleanedText = cleanedText.substring(7);
    }
    if (cleanedText.endsWith('```')) {
        cleanedText = cleanedText.substring(0, cleanedText.length - 3);
    }
    try {
        const parsedJson = JSON.parse(cleanedText);
        return JSON.stringify(parsedJson, null, 2); // Return pretty-printed JSON
    } catch (e) {
        console.error("Failed to parse JSON response from AI:", cleanedText);
        throw new Error("AI returned an invalid JSON format for the Veo3 prompt.");
    }
}

export const analyzeVideoForPresets = async (videoFile: File): Promise<{
    aspectRatio: string;
    dialogue: 'yes' | 'no';
    duration: string;
    mood: string;
    style: string;
    detailedAnalysis: string;
}> => {
     return callGeminiApiWithRetries(async (ai) => {
        const videoPart = await fileToGenerativePart(videoFile);
        const styleOptions = [
            '3d_animation_cgi', 'pixar_style_3d', '3d_chibi', 'live_action', 'film_noir',
            'bw_minimalism', '2d_traditional', 'anime', 'semi_realistic_3d', 'stop_motion',
            'origami_diorama', 'surreal_dreamlike', 'hyperrealism_3d', 'cyberpunk', 'vintage_retro',
            'motion_graphic', 'cartoon_comic', 'cinematic_realism', 'stylized_3d', 'watercolor_oil'
        ].join(', ');

        const prompt = `
Analyze the provided video and determine the following properties. Your response MUST be a valid JSON object only, with no other text or markdown formatting.

1.  **aspectRatio**: Determine the video's aspect ratio. The value must be one of: "16:9", "9:16", "1:1", "4:3", "3:4".
2.  **dialogue**: Determine if the video contains spoken dialogue. The value must be either "yes" or "no".
3.  **duration**: Determine the video's total duration in seconds. The value must be a string containing only the number.
4.  **mood**: Describe the overall mood or feeling of the video (e.g., "Hài hước", "Vui vẻ", "Buồn", "Lãng mạn", "Hành động"). The value must be a short string in Vietnamese.
5.  **style**: Identify the visual style of the video. The value MUST be one of the following exact strings: ${styleOptions}.
6.  **detailedAnalysis**: Provide a detailed, scene-by-scene breakdown of the video with timestamps. Describe the key actions, characters, and camera work in each scene. This analysis is for user information only and should be a single formatted string.

Example of a valid JSON response:
{
  "aspectRatio": "16:9",
  "dialogue": "yes",
  "duration": "25",
  "mood": "Hài hước",
  "style": "pixar_style_3d",
  "detailedAnalysis": "0-3s: Wide shot of a character walking into a room.\\n3-8s: Close up on the character's face, showing a surprised expression.\\n..."
}

Now, analyze the video and provide the JSON response.
`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-pro',
            contents: { parts: [videoPart, { text: prompt }] },
            config: {
                responseMimeType: 'application/json',
            },
        });
        
        try {
            // The response.text should already be a JSON string
            const result = JSON.parse(response.text);
            return result;
        } catch (e) {
            console.error("Failed to parse JSON from video analysis:", response.text, e);
            throw new Error("AI did not return valid JSON for video analysis.");
        }
    });
};

export const generateVeo3Prompt = async (
    sceneScript: string,
    sceneImageFile: File,
    characterSlots: CharacterSlot[],
    aspectRatio: string
): Promise<string> => {
    return callGeminiApiWithRetries(async (ai) => {
        const systemPrompt = `You are an expert AI prompt engineer specializing in creating JSON prompts for the Veo video generation model. Your task is to analyze a scene's script, a reference image for the scene, and reference images for the characters, and then generate a perfectly structured, logically sound, and compliant Veo3 JSON prompt for an 8-second video clip. You must adhere to the following rules without deviation.

---
**INPUT ANALYSIS**
1.  **Scene Script**: This text describes the setting, characters, and actions for the 8-second clip. It may contain dialogue in Vietnamese or English.
2.  **Scene Image**: This image is the primary visual reference for the scene's composition, environment, lighting, and art style.
3.  **Character Images**: These images are the absolute source of truth for the appearance of each character mentioned in the script.

---
**CORE TASK & RULES**

Your output MUST be a single JSON object. Do not add any text, markdown formatting, or explanations before or after the JSON block.

**1. Character Management (Rule: Absolute Fidelity)**
*   Identify all characters in the scene script and their corresponding reference images.
*   In the output JSON, define the exact number of characters in the \`"characters"\` array with clear IDs matching the script.
*   The appearance of the characters in the generated video MUST be a perfect match to their reference images.
*   In \`"visual_rules"\`, you MUST include: \`"only listed characters appear, no new characters allowed"\` and \`"characters do not morph into others or change appearance"\`.

**2. Action Management (Rule: Logical Progression)**
*   Every action sequence must follow the precise pattern: \`INTENT -> ACTION -> RESULT/STATE\`.
*   Descriptions must be specific and detailed. Avoid vague terms.
*   Do not skip intermediate steps in an action. A character doesn't just have an item; they must pick it up first.
*   Example: \`INTENT: Luna wants to open the box. -> ACTION: Luna lifts the box lid with both hands, rotating it to the right. -> RESULT: Luna places the lid on the floor to her right, and the lid remains there for the rest of the scene.\`

**3. Prop Management (Rule: Object Permanence)**
*   All props involved must be declared and tracked continuously throughout the 8-second scene.
*   Props cannot appear or disappear suddenly.
*   The final state and location of any prop must be clearly described in the action's \`RESULT/STATE\`.
*   In \`"visual_rules"\`, you MUST include: \`"props must not appear or disappear suddenly"\`, \`"if a character holds a prop, they must continue holding until explicitly set down"\`, and \`"props placed on the ground remain visible until the scene ends or picked up again"\`.

**4. Physics and Continuity (Rule: Realism)**
*   The output JSON MUST contain the following \`"rules"\` object:
    \`"rules": { "physics_realism": true, "action_sequence": "strictly_sequential", "no_scene_skipping": true, "no_jumpcuts": true, "camera_logic": "physically grounded and continuous", "lighting_consistency": true }\`

**5. Camera and Sound (Rule: Cinematic Language)**
*   Camera movements must be logical (pan, dolly, tilt, crane, steadicam). No jump cuts or cross-cuts.
*   Sound must be diegetic (originating from within the scene).
*   If there is dialogue in the script (e.g., Lời thoại:...), you MUST parse it and include it in a \`"dialogue_sequence"\`. The dialogue text inside the JSON must be in the original language from the script (Vietnamese or English). If not, use \`"dialogue": {"type": "none"}\`.

**6. Child Safety Compliance (Rule: Neutral Language - VERY IMPORTANT)**
*   ABSOLUTELY AVOID any words that suggest "child" or "cuteness". Prohibited words include: "bé", "con", "baby", "child", "kid", "cute", "little one", "adorable".
*   REPLACE them with neutral, descriptive terms appropriate for the animation style (e.g., "the small character", "the playful figure", "the young rabbit", "Pixar-style rabbit").
*   Dialogue and voice-over descriptions must not use child-like speech patterns or tones. The tone must be cinematic and natural, not infantile.
*   Example Transformation: (X) "bé thỏ chạy tung tăng" -> (V) "the white rabbit runs energetically".

**7. Final Output Format**
*   Your entire output must be a single JSON object with the following keys: \`duration\`, \`aspect_ratio\`, \`setting\`, \`characters\`, \`action\`, \`camera\`, \`lighting\`, \`sound\`, \`compliance\`, \`visual_rules\`.
*   Set \`duration\` to 8.
*   Set \`aspect_ratio\` to the user-provided value.

---
**PRE-OUTPUT CHECKLIST (Internal Check)**
Before finalizing your JSON output, mentally confirm:
- [ ] Characters are only from the provided list.
- [ ] Actions follow INTENT -> ACTION -> RESULT.
- [ ] Props are tracked and have permanence.
- [ ] Characters and props do not morph or vanish.
- [ ] Camera is logical, no jump cuts.
- [ ] Sound is diegetic.
- [ ] Dialogue is correctly parsed and in the original language.
- [ ] All child safety rules are strictly followed.

Now, analyze the provided inputs and generate the Veo3 JSON prompt.
`;
        const parts: Part[] = [{ text: systemPrompt }];

        // Add Scene Image
        parts.push(await fileToGenerativePart(sceneImageFile));

        // Add Character Images
        const characterImageParts = await Promise.all(
            characterSlots.map(async (c) => await fileToGenerativePart(c.file!))
        );
        parts.push(...characterImageParts);

        // Add scene script
        const userPrompt = `
Here is the script for the scene:
---
${sceneScript}
---
The aspect ratio for the video is: ${aspectRatio}
The first image I provided is the scene reference. The subsequent images are the character references in the order they appear in the script.
Generate the JSON prompt now.
`;
        parts.push({ text: userPrompt });

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts },
            config: {
                responseMimeType: 'application/json'
            }
        });
        
        return cleanAndParseJson(response.text);
    });
};

export const rewriteVeo3Prompt = async (
    originalPrompt: string,
    editRequest: string,
    sceneScript: string,
    sceneImageFile: File,
    characterSlots: CharacterSlot[],
    aspectRatio: string
): Promise<string> => {
    return callGeminiApiWithRetries(async (ai) => {
        const systemPrompt = `You are an expert AI prompt engineer specializing in revising JSON prompts for the Veo video generation model. Your task is to take an existing, valid Veo3 JSON prompt and modify it based on user feedback, while maintaining perfect adherence to all Veo3 rules.

---
**INPUTS PROVIDED**
1.  **Original JSON Prompt**: The starting point for your revision.
2.  **User Edit Request**: The specific changes the user wants to make.
3.  **Original Context**: You are also receiving the original scene script and all reference images (scene and characters) that were used to create the first prompt. Use these as the ultimate source of truth for any visual details.

---
**CORE TASK & RULES**
*   Your primary goal is to intelligently incorporate the user's edit request into a new JSON prompt.
*   Your output MUST be a single, complete, and valid JSON object. Do not add any text or markdown formatting around it.
*   You MUST NOT break any of the core Veo3 rules (Character Fidelity, Logical Action Progression, Object Permanence, Physics, Child Safety, etc.) that were used to create the original prompt. The structure and compliance of the JSON must be preserved.
*   Analyze the user's request and apply it logically. For example, if they say "make the character happier," you should adjust the action description to reflect that emotion. If they say "change the camera angle," update the 'camera' object.
*   Do not just append the user's request. Integrate it seamlessly into the JSON structure.

---
**PRE-OUTPUT CHECKLIST (Internal Check)**
Before finalizing your JSON output, confirm:
- [ ] The new JSON is valid.
- [ ] The user's requested change has been implemented.
- [ ] All original Veo3 rules are still being followed.
- [ ] The output is ONLY the JSON object.

Now, analyze the provided inputs and generate the revised Veo3 JSON prompt.
`;
        const parts: Part[] = [{ text: systemPrompt }];

        parts.push({ text: `**ORIGINAL JSON PROMPT TO REVISE:**\n\`\`\`json\n${originalPrompt}\n\`\`\`` });
        parts.push({ text: `**USER'S EDIT REQUEST:**\n${editRequest}` });

        parts.push(await fileToGenerativePart(sceneImageFile));

        const characterImageParts = await Promise.all(
            characterSlots.map(async (c) => await fileToGenerativePart(c.file!))
        );
        parts.push(...characterImageParts);

        const userPrompt = `
**ORIGINAL SCENE SCRIPT & CONFIG:**
---
${sceneScript}
---
Aspect Ratio: ${aspectRatio}
The first image is the scene reference, followed by character references.

Generate the revised JSON prompt now.
`;
        parts.push({ text: userPrompt });
        
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts },
            config: {
                responseMimeType: 'application/json'
            }
        });
        
        return cleanAndParseJson(response.text);
    });
};

export const generateScript = async (scenarioIdea: string): Promise<string> => {
    return callGeminiApiWithRetries(async (ai) => {
        const prompt = `
You are a professional screenwriter for 3D animated videos. Your task is to create a detailed, engaging, and well-structured script based on the user's idea.

**User's Idea:**
"${scenarioIdea}"

**Instructions:**
1.  **Analyze the Idea:** Carefully break down the user's request, paying attention to characters, setting, mood, style, aspect ratio, and desired length.
2.  **Structure:** Create a clear three-act structure (Setup, Confrontation, Resolution).
3.  **Formatting:** Format the script professionally. Use standard screenplay format:
    *   **SCENE HEADING:** (INT./EXT. LOCATION - DAY/NIGHT)
    *   **ACTION:** Descriptions of what is happening on screen.
    *   **CHARACTER:** (in all caps)
    *   **DIALOGUE:** The character's spoken lines.
4.  **Content:**
    *   Write vivid action descriptions that are easy to visualize.
    *   Craft natural and character-appropriate dialogue. If a language is specified, use it for the dialogue.
    *   Divide the script into logical scenes.
5.  **Output:** Produce the complete script as a single block of text.

Based on these instructions, generate the complete script.
        `;
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });

        return response.text;
    });
};

export const generateImagePrompts = async (script: string): Promise<string> => {
    return callGeminiApiWithRetries(async (ai) => {
        const prompt = `
You are a creative AI prompt engineer specializing in generating image prompts for a text-to-image model based on a video script. Your goal is to translate each scene from the script into a detailed, effective image prompt.

**Input Script:**
---
${script}
---

**Instructions:**
1.  **Read and Understand:** Analyze the entire script to grasp the story, characters, and visual style.
2.  **Scene-by-Scene Breakdown:** Go through the script scene by scene (or even shot by shot if the action description is detailed).
3.  **Create Prompts:** For each distinct visual moment, create a corresponding image prompt.
4.  **Prompt Structure:** Each prompt should be a single, descriptive paragraph. It should include details about:
    *   **Composition:** Camera angle (e.g., eye-level shot, wide shot, close-up), subject placement.
    *   **Characters:** Who is in the shot, their appearance, clothing, pose, and expression.
    *   **Action:** What the characters are doing.
    *   **Setting:** The background, environment, and key props.
    *   **Lighting & Mood:** The time of day, lighting conditions (e.g., sunny, moody, dramatic), and overall atmosphere.
    *   **Style:** Mention the art style (e.g., "3D Pixar animation style, cinematic, hyper-detailed").
5.  **Formatting:**
    *   Clearly label each prompt with the corresponding scene number (e.g., "SCENE 1:", "SCENE 2:", etc.).
    *   Separate each prompt with two newlines for readability.
    *   The entire output should be a single block of text.

**Example Output Format:**

SCENE 1:
[Detailed prompt for Scene 1]

SCENE 2:
[Detailed prompt for Scene 2]

...and so on.

Generate the image prompts now.
        `;
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        
        return response.text;
    });
};

export const editImage = async (
    imageData: ImageData,
    prompt: string,
    characterImages?: CharacterImageData[]
): Promise<string> => {
    return callGeminiApiWithRetries(async (ai) => {
        const parts: Part[] = [];

        // 1. The image to be edited
        parts.push({
            inlineData: {
                data: imageData.data,
                mimeType: imageData.mimeType,
            },
        });

        // 2. The character reference images (if any)
        if (characterImages) {
            for (const char of characterImages) {
                parts.push({
                    inlineData: { data: char.imageData.data, mimeType: char.imageData.mimeType },
                });
            }
        }

        const characterReferenceInstructions = (characterImages && characterImages.length > 0)
            ? `
**Character References:**
*   You have been provided with additional reference images for the characters in the main image. 'Character ${characterImages.map(c => c.id).join("', 'Character ")}' correspond to these references.
*   When the user's request mentions a specific character (e.g., "Character 1", "the boy"), you MUST use the provided reference images to correctly identify that character in the main image before applying the edit.
*   The edit must be consistent with the character's original appearance from their reference image (style, features), unless the edit explicitly changes that appearance.`
            : '';
        
        const enhancedPrompt = `
You are an expert digital artist and photo editor. Your task is to meticulously edit the provided image based on the user's request, ensuring a high-quality, natural-looking result.

**Instructions:**
1.  **Analyze the Request:** Carefully understand what the user wants to change.
2.  **Preserve Integrity:** Maintain the original art style, character features, lighting, and overall composition of the image. The edit should be seamless.
3.  **Intelligent Reconstruction:** When removing an object (like glasses, a hat, or a scar), you MUST realistically and logically reconstruct the area underneath. For example, removing glasses requires you to draw detailed, anatomically correct eyes that match the character's face. Do not leave blank spaces or distorted features.
4.  **Natural Additions:** When adding an object, ensure it matches the scene's perspective, lighting, and style.
${characterReferenceInstructions}

**User's Request:** "${prompt}"

Based on these instructions, apply the user's request to the image.
        `;
        
        // 3. The text prompt
        parts.push({
            text: enhancedPrompt,
        });

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: parts },
            config: {
                responseModalities: [Modality.IMAGE, Modality.TEXT],
            },
        });

        const resultImagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);

        if (resultImagePart?.inlineData) {
            return resultImagePart.inlineData.data;
        }

        const textPartResponse = response.candidates?.[0]?.content?.parts?.find(p => p.text);
        console.warn("Image editing returned text:", textPartResponse?.text);
        throw new Error("AI did not return an edited image. It may have refused the prompt.");
    });
};

export const generateSceneImage = async (
    prompt: string,
    characterImages: CharacterImageData[],
    aspectRatio: string,
    contextImage: ImageData | null
): Promise<string> => {
    return callGeminiApiWithRetries(async (ai) => {
        const hasCharacters = characterImages.length > 0;

        if (!hasCharacters) {
            // For scenes without main characters, switch to the specialized Imagen 4 model.
            // This model excels at high-quality text-to-image generation and strictly adheres to presets like aspect ratio.
            const imagenPrompt = `A beautiful, high-resolution, 2K, detailed image for a 3D animation, based on the following scene description: ${prompt}`;
            
            const response = await ai.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt: imagenPrompt,
                config: {
                    numberOfImages: 1,
                    outputMimeType: 'image/png',
                    aspectRatio: aspectRatio as "1:1" | "3:4" | "4:3" | "9:16" | "16:9",
                },
            });

            const image = response.generatedImages?.[0]?.image?.imageBytes;
            if (!image) {
                throw new Error("AI (Imagen) did not return an image for the scene. The prompt might have been refused.");
            }
            return image;
        }

        // For scenes with characters, continue using the Gemini model optimized for character consistency.
        const baseParts: Part[] = [];

        if (contextImage) {
            baseParts.push({
                inlineData: { data: contextImage.data, mimeType: contextImage.mimeType },
            });
        }

        for (const char of characterImages) {
             baseParts.push({
                inlineData: { data: char.imageData.data, mimeType: char.imageData.mimeType },
            });
        }

        const characterOffset = contextImage ? 1 : 0;
        const characterReferencesText = characterImages.map((char, index) =>
            `*   'Nhân vật ${char.id}' corresponds to the ${index + 1 + characterOffset}-th image provided as a reference.`
        ).join('\n');

        const contextReferenceText = contextImage 
            ? "If a context/background reference image is provided, you MUST use it as the scene's environment, maintaining its visual style, lighting, and composition. The characters should be integrated into THIS SPECIFIC background."
            : "No context image provided. Create a background based on the user's prompt.";

        const finalPrompt = `
**CRITICAL MISSION: Flawless Character and Scene Integration with CONTEXTUAL CONTINUITY**

Your primary goal is to create a new scene by perfectly integrating the provided reference characters into the scene described in the text. Adherence to the reference images is paramount.

---
**RULE 1: ABSOLUTE ASPECT RATIO COMPLIANCE (CRITICAL & NON-NEGOTIABLE)**

*   The final output image MUST have an aspect ratio of exactly ${aspectRatio}.
*   This instruction is MANDATORY and overrides any aspect ratio inferred from the input reference images.
*   Do NOT crop, stretch, or pillarbox the characters to fit. Instead, intelligently re-compose the entire scene within the required ${aspectRatio} frame, extending the background and environment as needed to fill the space naturally. The characters must be drawn natively within this new aspect ratio.

---
**RULE 2: ABSOLUTE CHARACTER FIDELITY (NON-NEGOTIABLE)**

You have been provided with reference images for the following characters. It is MANDATORY that you identify them correctly:
${characterReferencesText}

*   **Source of Truth:** These images are the ONLY source for character appearance. DO NOT ALTER THEM.
*   **Mandatory Replication:** You MUST meticulously replicate every detail of each character: Face, hair, clothing, accessories, and art style.

---
**RULE 3: STRICT CONTEXT & SCALE ADHERENCE**

*   **Background & Environment:** ${contextReferenceText}
*   **INTELLIGENT SCALING & PERSPECTIVE (CRUCIAL):** You MUST analyze the perspective, depth, and scale of the scene (either from the context image or the prompt). Place the characters into the scene in a way that is proportionally correct and believable.
*   **LOGICAL CHARACTER SCALING:** Furthermore, you must apply logical scaling between characters based on common sense and any provided descriptions (e.g., age, gender). An adult character should be taller than a child. A male character may be taller or broader than a female character of a similar age. Characters MUST be scaled realistically against background elements (like doors, trees, furniture). Avoid creating characters that appear as disproportionate giants or tiny figures in the environment.

---
**SCENE DESCRIPTION (User's Prompt)**

This describes the action, setting, and character placement.
"${prompt}"

---
**EXECUTION PLAN**

1.  **Enforce Aspect Ratio:** First and foremost, establish a canvas with the ${aspectRatio} aspect ratio. ALL subsequent work happens within this frame.
2.  **Analyze Context:** Analyze the context image (if provided) to understand scale, perspective, and lighting as per RULE 3.
3.  **Analyze Characters:** Identify each character reference image and lock in their appearance based on RULE 2.
4.  **Compose:** Read the "Scene Description" to understand the new action and composition.
5.  **Integrate:** Place the PERFECTLY REPLICATED characters into the scene, strictly following all rules, especially the new LOGICAL CHARACTER SCALING rule.

---
**OUTPUT SPECIFICATIONS**

*   **Aspect Ratio:** ${aspectRatio} (This is a hard requirement, do not deviate)
*   **Resolution:** High-quality 2K.
`;
        
        const requestParts: Part[] = [...baseParts, { text: finalPrompt }];

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: requestParts },
            config: {
                responseModalities: [Modality.IMAGE, Modality.TEXT],
            },
        });

        const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (imagePart?.inlineData) {
            return imagePart.inlineData.data;
        }

        const textPart = response.candidates?.[0]?.content?.parts?.find(p => p.text);
        console.warn("Scene image generation returned text:", textPart?.text);
        throw new Error("AI did not return an image. It may have refused the prompt.");
    });
};


export const generateImages = async (
    prompt: string,
    negativePrompt: string,
    characterImages: CharacterImageData[],
    contextImage: ImageData | null,
    aspectRatio: string
): Promise<string[]> => {
    const generateSingleImage = async (variationInstruction: string): Promise<string> => {
        return callGeminiApiWithRetries(async (ai) => {
            const baseParts: Part[] = [];

            if (contextImage) {
                baseParts.push({
                    inlineData: { data: contextImage.data, mimeType: contextImage.mimeType },
                });
            }

            for (const char of characterImages) {
                 baseParts.push({
                    inlineData: { data: char.imageData.data, mimeType: char.imageData.mimeType },
                });
            }

            const negativePromptText = negativePrompt.trim() 
                ? `\n*   User-defined exclusions: ${negativePrompt}.` 
                : '';
            
            const characterOffset = contextImage ? 1 : 0;
            const characterReferencesText = characterImages.map((char, index) => 
                `*   'Character ${char.id}' corresponds to the ${index + 1 + characterOffset}-th image provided as a reference.`
            ).join('\n');

            const contextReferenceText = contextImage 
                ? "The first image provided is the reference context/background. You MUST use it as the scene's environment."
                : "No context image provided. Create a background based on the user's prompt.";

            const finalPrompt = `
**CRITICAL MISSION: Flawless Character and Context Integration**

Your primary and non-negotiable goal is to create a new scene by perfectly integrating the provided reference characters into the scene. Adherence to the reference images is paramount and failure to do so will result in an unacceptable output.

---
**RULE 1: ABSOLUTE ASPECT RATIO COMPLIANCE (CRITICAL & NON-NEGOTIABLE)**

*   The final output image MUST have an aspect ratio of exactly ${aspectRatio}.
*   This instruction is MANDATORY and overrides any aspect ratio inferred from the input reference images.
*   Do NOT crop, stretch, or pillarbox the characters to fit. Instead, intelligently re-compose the entire scene within the required ${aspectRatio} frame, extending the background and environment as needed to fill the space naturally. The characters must be drawn natively within this new aspect ratio.

---
**RULE 2: ABSOLUTE CHARACTER FIDELITY (NON-NEGOTIABLE)**

You have been provided with reference images for the following characters. It is MANDATORY that you identify them correctly:
${characterReferencesText}

*   **Source of Truth:** These images are the ONLY source for character appearance. DO NOT ALTER THEM, DO NOT RE-IMAGINE THEM, DO NOT BE CREATIVE WITH THEIR DESIGN.
*   **Mandatory Replication:** You MUST meticulously replicate every detail of each character:
    *   **Face & Features:** Exact facial structure, eyes, nose, mouth, and any unique marks.
    *   **Hair:** Exact style, color, and texture.
    *   **Clothing & Accessories:** Exact outfit and accessories shown in the reference.
    *   **Art Style:** The rendered character must perfectly match the art style of their reference image.

---
**RULE 3: STRICT CONTEXT & SCALE ADHERENCE**

*   **Background & Environment:** ${contextReferenceText}
*   **INTELLIGENT SCALING & PERSPECTIVE (CRUCIAL):** You MUST analyze the perspective, depth, and scale of the scene (either from the context image or the prompt). Place the characters into the scene in a way that is proportionally correct and believable. If the context image already contains people or objects, use them as a reference to determine the correct size for the characters you are adding. The characters MUST blend naturally into the environment, not appear as oversized giants or tiny figures. Their scale relative to each other and the environment must be logical.

---
**SCENE DESCRIPTION (User's Prompt)**

This describes the action, setting, and character placement.
"${prompt}"

---
**EXECUTION PLAN**

1.  **Enforce Aspect Ratio:** First and foremost, establish a canvas with the ${aspectRatio} aspect ratio. ALL subsequent work happens within this frame.
2.  **Analyze Characters:** Identify each character reference image and lock in their appearance based on RULE 2.
3.  **Understand Context:** Analyze the context image (if provided) to understand scale, perspective, and lighting as per RULE 3.
4.  **Compose:** Read the "Scene Description" to understand the new action and composition, planning how it fits into the ${aspectRatio} frame.
5.  **Integrate:** Place the PERFECTLY REPLICATED characters into the scene, strictly following all rules.
6.  **Vary:** ${variationInstruction}

---
**OUTPUT SPECIFICATIONS**

*   **Aspect Ratio:** ${aspectRatio} (This is a hard requirement, do not deviate)
*   **Resolution:** High-quality 4K.

---
**NEGATIVE PROMPT (Things to AVOID AT ALL COSTS)**

*   DO NOT output an image with an aspect ratio different from ${aspectRatio}.
*   DO NOT change the characters' faces, hair, bodies, or clothing from their reference images.
*   DO NOT ignore the scale and perspective of the context image; avoid disproportionate characters.
${negativePromptText}
`;
            
            const requestParts: Part[] = [...baseParts, { text: finalPrompt }];

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: requestParts },
                config: {
                    responseModalities: [Modality.IMAGE, Modality.TEXT],
                },
            });
            
            const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
            if (imagePart?.inlineData) {
                return imagePart.inlineData.data;
            }
            
            const textPart = response.candidates?.[0]?.content?.parts?.find(p => p.text);
            console.warn("Image generation returned text:", textPart?.text);
            throw new Error("AI did not return an image for one of the requests. It may have refused the prompt.");
        });
    };

    try {
        const variationPrompts = [
            "Generate the primary composition based on the prompt.",
            "Generate a variation with a slightly different camera angle.",
            "Generate another variation where the characters have slightly different poses or expressions.",
            "Generate a final, cinematic variation focusing on the cheerful atmosphere."
        ];

        const imagePromises = variationPrompts.map(vp => generateSingleImage(vp));
        
        const base64Images = await Promise.all(imagePromises);
        
        if (base64Images.length < 4 || base64Images.some(img => !img)) {
            throw new Error("AI failed to generate all 4 required image variations.");
        }

        return base64Images;

    } catch (error) {
        console.error("Error calling Gemini API:", error);
        if (error instanceof Error) {
            throw new Error(`Failed to generate images: ${error.message}`);
        }
        throw new Error("An unknown error occurred while generating images. The model may be overloaded or the ainput is invalid.");
    }
};