import Generated3dModel from '../../model3d/Generated3dModel.jsx';

function MessageGenerated3dModels({models}) {
    return (
        <div className="message-generated-3d-models">
            {models.map((model) => (
                <Generated3dModel key={model.modelId} model={model}/>
            ))}
        </div>
    );
}

export default MessageGenerated3dModels;
