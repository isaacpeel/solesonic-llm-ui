import GeneratedVideo from '../../video/GeneratedVideo.jsx';

/*
 * Videos an assistant turn asked for, in whatever state they are in. Each follows its own status.
 */
function MessageGeneratedVideos({videos}) {
    const videoList = Array.isArray(videos) ? videos : [];

    if (videoList.length === 0) {
        return null;
    }

    return (
        <div className="message-generated-videos">
            {videoList.map((video) => (
                <GeneratedVideo key={video.videoId} video={video}/>
            ))}
        </div>
    );
}

export default MessageGeneratedVideos;
