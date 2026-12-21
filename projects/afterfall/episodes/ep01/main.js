import { startStudio } from '/shared/studio/main.js'
import { cast } from '../../studio-config.js'

await startStudio({
  cast,
  storageKey: 'afterfall_ep01_studio_v4',
  views: [
    { id: 'overview', label: '上帝俯视', position: [0, 7.6, 10.6], target: [0, 0.8, -3.5] },
    { id: 'side', label: '侧面纵深', position: [7.2, 3.2, -0.8], target: [-0.4, 1.2, -2.5] },
    { id: 'hero', label: '男主近景', position: [0.7, 1.65, 4.3], target: [-0.95, 1.15, 2.35] },
    { id: 'door', label: '防爆门外', position: [0, 2, -7.8], target: [0, 1.4, -15.5] },
    { id: 'cage', label: '隔离铁笼', position: [0.5, 2.2, 0.4], target: [3.2, 1.2, -3.2] }
  ],
  tracks: [
    { key: 'hero', label: '男主动作', color: '#f5a65b' },
    { key: 'infected', label: '感染者', color: '#68e89e' }
  ]
})
