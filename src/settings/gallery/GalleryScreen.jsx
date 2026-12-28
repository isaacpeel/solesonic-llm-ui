import {NavLink} from "react-router";
import {ChevronLeftIcon} from "@heroicons/react/24/solid";

import {useSharedData} from "../../context/useSharedData.jsx";
import MediaGallery from "./MediaGallery.jsx";
import "../UserSettings.css";

const GalleryScreen = () => {
    const {chatId} = useSharedData();

    return (
        <div className="settings-page">
            <div className="settings-scroll">
                <NavLink to={chatId ? `/chat/${chatId}` : "/"} className="settings-back-link">
                    <ChevronLeftIcon className="settings-back-icon"/>
                    Back to Chat
                </NavLink>

                <section className="settings-content gallery-screen-content">
                    <MediaGallery/>
                </section>
            </div>
        </div>
    );
};

export default GalleryScreen;
