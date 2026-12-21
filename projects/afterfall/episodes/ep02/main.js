import { startStudio } from '/shared/studio/main.js'
import { cast } from '../../studio-config.js'

await startStudio({
  cast,
  title: '敲门声',
  stages: ['scene', 'characters', 'animation', 'final'],
  lightGizmos: false,
  cameraPath: false,
  tracks: [
    { key: 'family', label: '父女动作', color: '#e3bd7c' },
    { key: 'shelter', label: '07 与值守员', color: '#82bdd2' }
  ]
})
