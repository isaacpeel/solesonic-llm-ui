import {useEffect, useRef, useState} from 'react';
import {PencilIcon} from '@heroicons/react/20/solid';
import {toast} from 'react-toastify';
import log from 'loglevel';
import {useKeycloak} from '../providers/KeycloakProvider.jsx';
import {AvatarImage, initialsFor} from '../common/UserAvatar.jsx';
import userAvatarService from '../service/UserAvatarService.js';
import {ACCEPT_ATTRIBUTE, avatarDataUrlFromFile, isAcceptedAvatarFile} from '../util/avatarImage.js';
import AvatarFramingDialog from './AvatarFramingDialog.jsx';

/**
 * Click-to-change avatar for the signed-in user. The picture is center-cropped to a square in
 * the browser, uploaded to the API (which validates it and stores it in Keycloak's native
 * `picture` attribute), then userinfo is refreshed so the new image shows everywhere at once.
 */
const AvatarPicker = () => {
    const {user, refreshUser} = useKeycloak();
    const fileInputRef = useRef(null);
    const [isBusy, setIsBusy] = useState(false);
    const [pendingFile, setPendingFile] = useState(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const pickerRef = useRef(null);

    const hasPicture = !!user?.picture;

    useEffect(() => {
        if (!isMenuOpen) {
            return undefined;
        }

        const closeOnOutsidePointer = (event) => {
            if (!pickerRef.current?.contains(event.target)) {
                setIsMenuOpen(false);
            }
        };

        const closeOnEscape = (event) => {
            if (event.key === 'Escape') {
                setIsMenuOpen(false);
            }
        };

        document.addEventListener('pointerdown', closeOnOutsidePointer);
        document.addEventListener('keydown', closeOnEscape);

        return () => {
            document.removeEventListener('pointerdown', closeOnOutsidePointer);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [isMenuOpen]);

    const pickFile = () => {
        setIsMenuOpen(false);

        if (!isBusy) {
            fileInputRef.current?.click();
        }
    };

    const handleAvatarClick = () => {
        if (isBusy) {
            return;
        }

        if (hasPicture) {
            setIsMenuOpen((open) => !open);
            return;
        }

        pickFile();
    };

    const handleFileChosen = async (event) => {
        const file = event.target.files?.[0];

        // Reset first so choosing the same file again still fires a change event.
        event.target.value = '';

        if (!file) {
            return;
        }

        if (!isAcceptedAvatarFile(file)) {
            toast.error('Could not set your avatar: Choose a png, jpeg or webp image');
            return;
        }

        setPendingFile(file);
    };

    const uploadFile = async (file) => {
        setPendingFile(null);
        setIsBusy(true);

        try {
            const avatar = await avatarDataUrlFromFile(file);
            await userAvatarService.set(avatar);
            await refreshUser();
            toast.success('Avatar updated');
        } catch (caughtError) {
            log.error('[AvatarPicker] Failed to set the avatar:', caughtError);
            toast.error(caughtError?.message ? `Could not set your avatar: ${caughtError.message}` : 'Could not set your avatar. Please try again.');
        } finally {
            setIsBusy(false);
        }
    };

    const handleRemove = async () => {
        setIsMenuOpen(false);
        setIsBusy(true);

        try {
            await userAvatarService.remove();
            await refreshUser();
            toast('Avatar removed');
        } catch (caughtError) {
            log.error('[AvatarPicker] Failed to remove the avatar:', caughtError);
            toast.error('Could not remove your avatar. Please try again.');
        } finally {
            setIsBusy(false);
        }
    };

    return (
        <div className="avatar-picker" ref={pickerRef}>
            <button
                type="button"
                className="avatar-picker-button"
                onClick={handleAvatarClick}
                disabled={isBusy}
                aria-label={hasPicture ? 'Edit your photo' : 'Add a photo'}
                aria-haspopup={hasPicture ? 'menu' : undefined}
                aria-expanded={hasPicture ? isMenuOpen : undefined}
                aria-busy={isBusy}
            >
                <span className="avatar-picker-frame">
                    <AvatarImage src={user?.picture} alt="" className="avatar-picker-image">
                        <span className="general-settings-avatar">{initialsFor(user)}</span>
                    </AvatarImage>
                    {isBusy && <span className="avatar-picker-spinner" aria-hidden="true"/>}
                    <span className="avatar-picker-badge" aria-hidden="true">
                        <PencilIcon/>
                    </span>
                </span>
                <span className="avatar-picker-caption">{hasPicture ? 'Click to edit' : 'Add a photo'}</span>
            </button>

            {isMenuOpen && (
                <div className="avatar-picker-menu" role="menu" aria-label="Photo">
                    <button type="button" role="menuitem" className="avatar-picker-menu-item" onClick={pickFile}>
                        Upload a new photo
                    </button>
                    <button type="button" role="menuitem" className="avatar-picker-menu-item avatar-picker-menu-item--danger" onClick={handleRemove}>
                        Remove photo
                    </button>
                </div>
            )}

            {pendingFile && (
                <AvatarFramingDialog
                    file={pendingFile}
                    onUse={uploadFile}
                    onCancel={() => setPendingFile(null)}
                />
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT_ATTRIBUTE}
                hidden
                onChange={handleFileChosen}
            />
        </div>
    );
};

export default AvatarPicker;