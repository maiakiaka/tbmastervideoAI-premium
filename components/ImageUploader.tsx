
import React, { useRef } from 'react';
import { UploadIcon } from './icons/UploadIcon';

interface ImageUploaderProps {
    id: string;
    placeholderLabel: string;
    previewUrl: string | null;
    onUpload: (file: File) => void;
    isCharacter: boolean;
    children?: React.ReactNode;
}

export const ImageUploader = React.forwardRef<HTMLInputElement, ImageUploaderProps>((
    { id, placeholderLabel, previewUrl, onUpload, isCharacter, children }, 
    ref
) => {
    const inputRef = useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => inputRef.current!);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            onUpload(e.target.files[0]);
        }
        // Reset the input value to allow uploading the same file again
        e.target.value = '';
    };

    const handleContainerClick = () => {
        // Only trigger click if there's no preview or if it's not a character slot with its own interactions
        if (!previewUrl) {
            inputRef.current?.click();
        }
    };

    return (
        <div className="w-full h-full relative group">
            <input
                type="file"
                id={id}
                ref={inputRef}
                className="hidden"
                accept="image/png, image/jpeg, image/webp"
                onChange={handleFileChange}
            />
            {previewUrl ? (
                <>
                    <img src={previewUrl} alt="Preview" className="w-full h-full object-cover rounded-md" />
                    {children}
                </>
            ) : (
                <div
                    onClick={handleContainerClick}
                    className="cursor-pointer w-full h-full flex flex-col items-center justify-center border-2 border-dashed border-[var(--border-primary)] rounded-lg hover:border-[var(--border-accent)] hover:bg-[var(--background-tertiary)] transition-all duration-300"
                >
                    <div className="text-center text-[var(--text-secondary)] p-4">
                        <UploadIcon />
                        <p className="mt-2 text-sm">{placeholderLabel}</p>
                    </div>
                </div>
            )}
        </div>
    );
});