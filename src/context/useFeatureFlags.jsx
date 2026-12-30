import {useContext} from 'react';
import {FeatureFlagsContext} from './FeatureFlagsContext.jsx';

export const useFeatureFlags = () => useContext(FeatureFlagsContext);
