// The cache and the fetch handler are confined to this laboratory's directory.
const prefix='mobot-lab:'+self.registration.scope+':';
const release=215;
const cacheName=prefix+'2026-12-28.215-training';
const files=[
  'mission-guide.js',
  'instruments.js',
  'precision.js',
  'training-log.js',
  'training-hub.js',
  'media/modes/clear1986.webp',
  'media/modes/clear1987.webp',
  'media/modes/survey1986.webp',
  'media/modes/survey1987.webp',
  'media/modes/curb1986.webp',
  'media/modes/curb1987.webp',
  'curb.html','curb.css','curb.js','curb-physics.js','curb-profile.js','curb-yard.js',
  'debris.js','mission-sound.js','mission-tracks.js',
  'running-gear87.js',
  'likeness-199.html',
  'likeness-200.js',
  'data/visual-points-199-200.csv',
  'data/source-provenance-20261231.csv',
  'data/source-provenance-20261231-r2.csv',
  'data/source-provenance-20261231-r3.csv',
  'data/source-provenance-20261231-r4.csv',
  'data/source-provenance-20261231-r5.csv',
  'data/source-provenance-20261231-r6.csv',
  'data/source-provenance-20270101-r7.csv',
  'data/source-provenance-20270101-r8.csv',
  'data/source-provenance-20270101-r9.csv',
  'data/source-provenance-20270101-r10.csv',
  'history.html','history-en.html',
  'source-provenance.js',
  'evidence-gaps.html','archive-search.html','archive-search-en.html',
  'archive-duplicates.html','data/archive-frame-groups-20270101.csv','data/archive-duplicate-review-20270101.csv',
  'kuzin-review.html','media/compare/h05-v44-workshop.webp',
  'media/likeness/1986-alt200.webp',
  'media/likeness/1986-next200.webp',
  'media/likeness/1986-prevAngle200.webp',
  'media/likeness/1987-alt200.webp',
  'media/likeness/1987-front200.webp',
  'media/likeness/1987-next200.webp',
  'media/likeness/1987-prevAngle200.webp',
  'media/likeness/1987-rear199.webp',
  'media/likeness/1987-rear200.webp',
  'likeness-198.html','likeness-199.js','media/likeness/1986-next199.webp','media/likeness/1986-alt199.webp','media/likeness/1987-next199.webp','media/likeness/1987-alt199.webp','media/likeness/1987-front198.webp','media/likeness/1987-front199.webp',
  'likeness-197.html','likeness-198.js','media/likeness/1986-next198.webp','media/likeness/1986-alt198.webp','media/likeness/1987-next198.webp','media/likeness/1987-alt198.webp',
  'likeness-197.js','likeness-196.html',
  'media/likeness/1986-next197.webp',
  'media/likeness/1986-alt196.webp',
  'media/likeness/1986-alt197.webp',
  'media/likeness/1987-next197.webp',
  'media/likeness/1987-alt196.webp',
  'media/likeness/1987-alt197.webp',
  'media/likeness/1987-steady197.webp',

  'offline-revision.js','site.js','site.css','workbench.css','archive-view.css','mission.css','tour.js','view-library.js','directory.js',
  'console44.js','survey.js','cleanup.js','traction.js','tether.js','roof-materials.js','media/roof/concrete.jpg','media/roof/rust.jpg','media/roof/sky.jpg','roof-scene.js','roof-controls.js',
  'first31.js','mvtu.js','likeness.html','likeness-data.js','likeness-195.html',
  'media/likeness/1986-prev.webp','media/likeness/1986-next.webp','media/likeness/1986-steady.webp',
  'media/likeness/1987-prev.webp','media/likeness/1987-next.webp','media/likeness/1987-steady.webp',
  'media/likeness/1986-start.webp','media/likeness/1986-lock.webp','media/likeness/1986-final.webp',
  'media/likeness/1987-start.webp','media/likeness/1987-lock.webp','media/likeness/1987-final.webp',
  'media/five-views/1986-v31-front.webp',
  'media/five-views/1986-v31-iso.webp',
  'media/five-views/1986-v31-opposite.webp',
  'media/five-views/1986-v31-side.webp',
  'media/five-views/1986-v31-top.webp',
  'media/five-views/1987-v44-front.webp',
  'media/five-views/1987-v44-iso.webp',
  'media/five-views/1987-v44-opposite.webp',
  'media/five-views/1987-v44-side.webp',
  'media/five-views/1987-v44-top.webp',
  'media/posters/1986-v31.webp',
  'media/posters/1987-v44.webp',
  'second44.js',
  'software.js',
  'mission-graphics.js','mission-surface.js','mission-dust.js','mission-optics.js',
  'showroom.js','studio.js','first30.js','second43.js','editions.js',
  'media/posters/1986-v30.webp','media/five-views/1986-v30-iso.webp','media/five-views/1986-v30-front.webp','media/five-views/1986-v30-side.webp','media/five-views/1986-v30-opposite.webp','media/five-views/1986-v30-top.webp',
  'media/posters/1987-v43.webp','media/five-views/1987-v43-iso.webp','media/five-views/1987-v43-front.webp','media/five-views/1987-v43-side.webp','media/five-views/1987-v43-opposite.webp','media/five-views/1987-v43-top.webp',
  'model.js','console3d.js','1987.html','exhibit42.js',
  'photo-check.html',
  'joint-audit.html','camera-study.html','camera-study-ui.js','models/exhibit-headlights.js','models/scoop-face-study.js','camera-evidence-panel.js','camera-evidence-panel.css','models/ktp63-study.js','models/boom-continuity.js','models/camera-mount-study.js',
  'data/archive-audit-revision.csv','downloads/mobot-1986-v29a.glb',
  'downloads/mobot-1987-v41.glb','models/mobot-ch-hv-1986-v29a-sleeve.js',
  'models/mobot-engineering-v41-wheel-faces.js','media/posters/1986-v29a.webp',
  'media/posters/1987-v41.webp','media/compare/archive-audit-f6.webp',
  'media/compare/archive-audit-f9.webp','media/compare/archive-audit-m02.webp',
  'media/compare/archive-audit-p014.webp','media/compare/archive-audit-s04.webp',
  'research/archive-audit-fit.mjs','research/archive-audit-marks.json',
  'research/archive-audit-motion.json','research/archive-audit-pixels.json',
  'research/archive-audit-pixels.py','research/archive-audit-plates.py',
  'research/archive-audit-release.json','research/archive-audit-results.json',
  'technical-specs.js','motion-guard.js','yard-collision.js','data/technical-specifications.csv',
  'data/joint-marks-revision.csv','downloads/mobot-1986-v28a.glb','downloads/mobot-1987-v40.glb',
  'media/compare/joint-marks-f6.webp','media/compare/joint-marks-m02.webp','media/compare/joint-marks-p014.webp',
  'media/compare/joint-marks-s04.webp','media/posters/1986-v28a.webp','media/posters/1987-v40.webp',
  'models/bucket-ground.js','models/mobot-ch-hv-1986-v28a-link.js','models/mobot-engineering-v40-flange.js',
  'research/joint-marks-clearance.json','research/joint-marks-clearance.mjs','research/joint-marks-fit.mjs',
  'research/joint-marks-input.json','research/joint-marks-motion.json','research/joint-marks-plates.py',
  'research/joint-marks-release.json','research/joint-marks-reprint.json','research/joint-marks-reprint.py',
  'research/joint-marks-results.json',
  'data/outer-hardware-heel.csv','data/outer-hardware-revision.csv','downloads/mobot-1986-v27a.glb',
  'downloads/mobot-1987-v39.glb','media/compare/hardware-f6.webp','media/compare/hardware-m02.webp',
  'media/compare/hardware-p014.webp','media/compare/hardware-p031.webp','media/compare/hardware-s04.webp','media/posters/1986-v27a.webp',
  'media/posters/1987-v39.webp','models/mobot-ch-hv-1986-v27a-mast.js','models/mobot-engineering-v39-shoes.js',
  'research/outer-hardware-clearance.json','research/outer-hardware-clearance.mjs','research/outer-hardware-fit.mjs',
  'research/outer-hardware-marks.json','research/outer-hardware-motion.json','research/outer-hardware-pixels.json',
  'research/outer-hardware-pixels.py','research/outer-hardware-plates.py','research/outer-hardware-release.json',
  'research/outer-hardware-results.json','research/outer-hardware-winter.json','research/outer-hardware-winter.py',
  'research/suspension-pose-separation.json','research/suspension-pose-separation.mjs',
  'motion-study.html','motion-study-ui.js','motion-study.css','models/loader-stations.js','models/motion-study.js',
  'research/motion-release.json','research/motion-marks.json','research/motion-fit.py','research/motion-fit.json','research/motion-check.mjs','research/motion-check.json',
  'research/motion-winter-marks.json','research/motion-winter.py','research/motion-winter.json','research/motion-contacts.mjs','research/motion-contacts.json',
  'research/motion-plates.py','data/motion-revision.csv','media/compare/motion-1986.webp','media/compare/motion-1987.webp',
  'downloads/mobot-1986-v26a-mast-trial-F9.glb','downloads/mobot-1987-v38-two-axis-trial-100.glb',
  'data/batanov-file-review.csv','media/compare/batanov-raised.webp','research/batanov-raised-marks.json',
  'research/batanov-raised-check.mjs','research/batanov-raised-results.json','research/batanov-raised-plate.py',
  'research/batanov-front-marks.json','research/batanov-front-read.py','research/batanov-reprints.py',
  'models/mobot-ch-hv-1986-v26a-relief.js','models/mobot-engineering-v38-tilt.js',
  'data/lift-surfaces-revision.csv','data/lift-surfaces-heel.csv','downloads/mobot-1986-v26a.glb','downloads/mobot-1987-v38.glb',
  'media/posters/1986-v26a.webp','media/posters/1987-v38.webp','media/compare/lift-ribs-m02.webp','media/compare/lift-ribs-f6.webp',
  'media/compare/lift-neck-f6.webp','media/compare/lift-housing-s04.webp','media/compare/lift-housing-s06.webp',
  'research/lift-rib-read.py','research/lift-surfaces-fit.mjs','research/lift-surfaces-marks.json','research/lift-surfaces-results.json','research/lift-surfaces-motion.json',
  'research/lift-surfaces-clearance.mjs','research/lift-surfaces-clearance.json','research/lift-surfaces-plates.py','research/lift-surfaces-release.json',
  'home.css','agent-workspace.js','media/modes/operator.webp','media/modes/roof.webp',
  'research/support-frames-clearance.json','research/support-frames-clearance.mjs',
  'models/mobot-ch-hv-1986-v25a-yoke.js','models/mobot-engineering-v37-carrier.js','data/support-frames-revision.csv',
  'data/support-frames-heel.csv','downloads/mobot-1986-v25a.glb','downloads/mobot-1987-v37.glb',
  'media/posters/1986-v25a.webp','media/posters/1987-v37.webp','research/support-frames-fit.mjs',
  'research/support-frames-marks.json','research/support-frames-motion.json','research/support-frames-plates.py',
  'research/support-frames-release.json','research/support-frames-results.json','media/compare/support-carrier-s04.webp',
  'media/compare/support-carrier-s06.webp','media/compare/support-trial-f6.webp','media/compare/support-trial-f9.webp',
  'media/compare/support-trial-m02.webp','media/compare/support-wheels-f6.webp','media/compare/support-wheels-m02.webp',
  'media/compare/support-wire-f6.webp','media/compare/support-wire-f9.webp','media/compare/support-wire-m02.webp',
  'models/mobot-ch-hv-1986-v24-cover.js','models/mobot-engineering-v36-journal.js','data/outer-faces-revision.csv',
  'data/outer-faces-heel.csv','downloads/mobot-1986-v24.glb','downloads/mobot-1987-v36.glb',
  'media/posters/1986-v24.webp','media/posters/1987-v36.webp','research/outer-faces-fit.mjs',
  'research/outer-faces-marks.json','research/outer-faces-motion.json','research/outer-faces-plates.py',
  'research/outer-faces-release.json','research/outer-faces-results.json','media/compare/outer-faces-f6.webp',
  'media/compare/outer-faces-m02.webp','media/compare/outer-faces-s04.webp','media/compare/outer-faces-s06-winter.webp',
  'media/compare/outer-faces-s06.webp',
  'operator-stills.html','showcase.html','en.html','media/share/mobot-1986-1987-v31-v44.jpg','downloads/mobot-exhibit-v31-v44-12s.mp4','downloads/mobot-exhibit-v31-v44-en-12s.mp4','media/share/mobot-exhibit-v31-v44-en-poster.jpg','downloads/mobot-showcase-a4.pdf','downloads/mobot-showcase-current-a4.pdf','downloads/mobot-showcase-en-a4.pdf','downloads/mobot-visual-comparison-a4.pdf','downloads/mobot-five-views-a4.pdf','downloads/mobot-headlights-a4.pdf','downloads/mobot-headlights-offline.html','media/modes/1986-dusk-off.webp','media/modes/1986-dusk-on.webp',
  'media/modes/1987-dusk-off.webp','media/modes/1987-dusk-on.webp',
  'operator.html','operator.css','operator.js','operator-controls.js','operator-room.js','operator-yard.js','offline-save.js',
  'models/mobot-ch-hv-1986-v23a-folds.js','models/mobot-engineering-v35-frame.js',
  'research/folds-frame-marks.json','research/folds-frame-fit.mjs','research/folds-frame-results.json','research/folds-frame-release.json','research/folds-frame-motion.json','data/folds-frame-heel.csv','data/folds-frame-revision.csv',
  'downloads/mobot-1986-v23a.glb','downloads/mobot-1987-v35.glb','media/posters/1986-v23a.webp','media/posters/1987-v35.webp',
  'media/compare/folds-frame-f6.webp','media/compare/folds-frame-m02.webp','media/compare/folds-frame-f9.webp','media/compare/folds-frame-s04.webp','media/compare/folds-frame-s06.webp','research/folds-frame-plates.py',
  'research/photo-details-release.json',
  'models/mobot-ch-hv-1986-v22-ribs.js','models/mobot-engineering-v34-jaw-break.js','models/field-hood-mark.js',
  'downloads/mobot-1986-v22.glb','downloads/mobot-1987-v34.glb','data/photo-details-heel.csv',
  'data/photo-details-revision.csv','media/posters/1986-v22.webp','media/posters/1987-v34.webp',
  'research/photo-details-fit.mjs','research/photo-details-marks.json','research/photo-details-motion.json',
  'research/photo-details-plates.py','research/photo-details-results.json','media/compare/photo-details-f6.webp',
  'media/compare/photo-details-f9.webp','media/compare/photo-details-hood.webp','media/compare/photo-details-m02.webp',
  'media/compare/photo-details-s04.webp','media/compare/photo-details-s06.webp',
  'media/compare/support-position.webp','data/support-position.csv','research/support-position.mjs','research/support-position.json',
  'research/nose-loop.mjs','research/nose-loop.json','research/wheel-stations.py',
  'models/mobot-ch-hv-1986-heel-trial.js','downloads/mobot-1986-v21-exp.glb','media/compare/heel-trial.webp','research/heel-contact.mjs','data/heel-contact.csv',
  'models/mobot-ch-hv-1986-v20-bucket-model.js','models/mobot-engineering-v33-jaw-model.js','data/plate-edges-revision.csv',
  'research/plate-edges-fit.mjs','research/plate-edges-marks.json','research/plate-edges-results.json','research/plate-edges-motion.json',
  'research/plate-edges-reprint.json','research/plate-edges-reprint.py',
  'research/plate-edges-release.json','research/plate-edges-plates.py','downloads/mobot-1986-v20.glb','downloads/mobot-1987-v33.glb',
  'media/posters/1986-v20.webp','media/posters/1986-v21-exp.webp','media/posters/1987-v33.webp','media/compare/plate-edges-f6.webp','media/compare/plate-edges-m02.webp',
  'media/compare/plate-edges-s04.webp','media/compare/plate-edges-s06.webp','media/compare/plate-edges-controls.webp',
  'models/mobot-ch-hv-1986-v19-mast-model.js','models/mobot-engineering-v32-field-model.js','data/exterior-revision.csv',
  'research/exterior-marks.json','research/exterior-results.json','research/exterior-release.json','research/exterior-motion.json',
  'media/posters/1986-v19.webp','media/posters/1987-v32.webp','media/compare/exterior-f6.webp','media/compare/exterior-f9.webp',
  'media/compare/exterior-s04.webp','media/compare/exterior-s06.webp','media/compare/exterior-m02.webp','media/compare/exterior-blade-control.webp','downloads/mobot-1986-v19.glb','downloads/mobot-1987-v32.glb',
  'models/mobot-engineering-v31-cheek-model.js','media/posters/1987-v31.webp','research/cheek-release.json',
  'media/compare/cheek-s04.webp','media/compare/cheek-s06.webp','data/cheek-revision.csv','downloads/mobot-1987-v31.glb',
  'models/mobot-ch-hv-1986-v18-profile-model.js','models/mobot-engineering-v30-profile-model.js','data/profile-audit.csv',
  'research/profile-cameras.json','research/profile-cameras.py','research/profile-marks.json',
  'research/profile-fit.mjs','research/profile-results.json','research/profile-motion.mjs',
  'research/profile-release.json','research/profile-motion.json','research/profile-plates.py','downloads/mobot-1986-v18.glb',
  'downloads/mobot-1987-v30.glb','media/posters/1986-v18.webp','media/posters/1987-v30.webp',
  'media/compare/profile-m02.webp','media/compare/profile-head.webp','media/compare/profile-configuration.webp',
  'media/compare/profile-f6.webp','media/compare/profile-f9.webp','media/compare/profile-s04.webp',
  'media/compare/profile-s06.webp',
  'models/archive-exterior.js','models/mobot-ch-hv-1986-v17-workshop-lab-model.js','models/mobot-engineering-v29-workshop-lab-model.js',
  'research/workshop-fit.mjs','research/workshop-marks.json','research/workshop-results.json','research/workshop-pixels.py','research/workshop-pixel-results.json',
  'media/posters/1986-v17.webp','media/posters/1987-v29.webp','media/compare/mast-v16.webp','media/compare/mast-v17.webp','media/compare/loader-v28.webp','media/compare/loader-v29.webp',
  'models/mobot-ch-hv-1986-v16-front-lab-model.js','models/mobot-engineering-v28-docking-lab-model.js','research/archive-equipment-fit.mjs','research/archive-equipment-marks.json','research/archive-equipment-results.json','research/archive-equipment-pixels.py',
  'media/posters/1986-v16.webp','media/posters/1987-v28.webp','media/compare/front-v15.webp','media/compare/front-v16.webp','media/compare/docking-v27.webp','media/compare/docking-v28.webp','media/compare/hood-v27.webp','media/compare/hood-v28.webp',
  'index.html','release.html','release.css','media/compare/hood-v13.webp','media/compare/hood-v14.webp','media/compare/jaw-v23.webp','media/compare/jaw-v27.webp','parts-audit.html','parts-audit.css','variants-audit.html','variants-audit.css','media/compare/jaw-cheeks-v14.webp','media/compare/jaw-cheeks-v15.webp','research/v15-jaw-marks-evidence.json','data/variant-rating.csv','research/variant-register-evidence.json','research/jaw-only-evidence.json','research/jaw-only-evidence.mjs','research/variant-register-evidence.mjs','data/parts-audit.csv','research/raised-sequence-summary.json','research/raised-sequence.mjs','research/exhibit-cycles-results.json','research/exhibit-cycles.mjs','research/bucket-factorial-results.json','research/bucket-floor-comparison.glb','research/bucket-floor-comparison.jpg','research/bucket-floor-results.json','research/bucket-common-results.json','parameter-study.html','parameter-study.css','parameter-study-ui.mjs','research/parameter-study.mjs','research/parameter-study-results.json','research/parameter-study-robustness-results.json','research/parameter-study.md','research/parameter-study-robustness.md','research/bucket-profile-study-results.json','research/bucket-profile-study.md','research/bucket-v26-candidate.md','research/hanger-compatibility.mjs','research/hanger-compatibility.md','research/hanger-compatibility-results.json','geometry-audit.html','research/grapple-silhouette-evidence.json','research/grapple-silhouette-study.py','research/grapple-silhouette-samples.mjs','research/mast-width-evidence.json','research/mast-width-study.mjs','research/boom-periodic-evidence.json','research/boom-periodic-traces.py','prototypes.html','prototypes.js','style.css','rgsu-brand.css','rgsu-pages.css','app.js','catalog.js','evidence.js','inspection.js','registrations.js',
  'operations.html','operations.css','operations.js','operations-scene.js',
  'photo-observations.html','photo-observations.css','photo-observations.js',
  'photo-overlay.js','photo-overlay-renderer.js','photo-projection.js','photo-projection-notes.js',
  'scene-link.js','archive.js','presentation.js','lab-navigation.js','viewer.js','xr.js','icons.js','mark.svg',
  'dual.js','isolation.js','explosion.js','research.js','research-ui.js','pose-check.js','loader-contact.js','contact-inspection.js','contact-scene.js','variants.js','cycles.js','export-model.js','engine/contact.js',
  'engine/exporters/GLTFExporter.js','engine/THREE-LICENSE.txt',
  'data/1986-passport.json','data/1986-pose-audit.txt','data/chassis-camera-check.json','data/1987-passport.json','data/release-data.json',
  'data/operations.json','data/photo-observations.json',
  'media/five-views/1986-v29a-iso.webp','media/five-views/1987-v41-iso.webp','media/five-views/1986-v29a-side.webp','media/five-views/1987-v41-side.webp','media/five-views/1986-v29a-opposite.webp','media/five-views/1987-v41-opposite.webp','media/five-views/1986-v29a-front.webp','media/five-views/1987-v41-front.webp','media/five-views/1986-v29a-top.webp','media/five-views/1987-v41-top.webp',
  'downloads/mobot-compare-offline.html','downloads/mobot-compare-offline-en.html','downloads/','downloads/index.html','downloads/download.js','downloads/README-RU.txt','downloads/manifest.json',
  'engine/three.core.min.js','engine/three.module.min.js','engine/controls/OrbitControls.js',
  'engine/orthographic-raster.js','engine/qr.js',
  'models/mobot-ch-hv-1986-research-v6-model.js','models/mobot-ch-hv-1986-research-v7-model.js',
  'models/mobot-ch-hv-1986-v9-cover-lab-model.js','models/mobot-ch-hv-1986-v10-cover-only-lab-model.js','models/mobot-ch-hv-1986-v11-rim-tone-lab-model.js','models/mobot-ch-hv-1986-v12-cover-ring-lab-model.js','models/mobot-ch-hv-1986-v13-camera-cheek-lab-model.js','models/mobot-ch-hv-1986-v14-hood-silhouette-lab-model.js','models/mobot-ch-hv-1986-v15-jaw-marks-lab-model.js','research/hood-silhouette-evidence.json','research/hood-silhouette-study.py','research/camera-cheek-evidence.json','research/camera-cheek-study.py','research/cover-ring-evidence.json','research/cover-ring-study.py','research/rim-tone-evidence.json','research/rim-tone-study.py','research/rim-tone-render.mjs','research/rim-tone-compare.webp','models/mobot-engineering-v23-model.js','models/mobot-ch-hv-1986-v8-lab-model.js','models/mobot-engineering-v24b-actuator-lab-model.js','models/mobot-engineering-v25-jaw-edge-lab-model.js','models/mobot-engineering-v26-bucket-lab-model.js','models/mobot-engineering-v27-jaw-only-lab-model.js','models/mobot-kinematics-v15.js',
  'media/brand-fonts/Evolventa-Regular.woff','media/brand-fonts/Evolventa-Bold.woff','media/brand-fonts/BebasNeue-Bold.woff','media/inter.woff','media/sktbpr.png','media/rgsu.png','media/1986-overview.webp','media/1987-overview.webp',
  'media/posters/1986-v7.webp','media/posters/1987-v23.webp','media/posters/1986-v14.webp','media/posters/1987-v27.webp',
  'media/1986-fig6.webp','media/1986-fig9.webp','media/1986-hangar-audit.webp','media/1987-before-dispatch.webp','media/1987-front.webp',
  'media/1987-snow-side.webp','media/1987-breaker.webp','media/archive/1986-operator.webp',
  'media/archive/1986-transport.webp','media/archive/1987-pair.webp','media/archive/1987-demonstration.webp',
  'media/observations/1987-before-dispatch.jpg','media/observations/1987-snow-side.jpg'
];
const assets=new Set(files.map(file=>new URL(file,self.registration.scope).href));
const archiveAssets=new Set([...assets].filter(url=>new URL(url).pathname.endsWith('.glb')));
const coreAssets=new Set([...assets].filter(url=>!archiveAssets.has(url)));
const entry=new URL('index.html',self.registration.scope).href;
// Historical documents can receive new citations without a new 3D release.
// Revalidate only these known HTML navigations; keep the exhibit's coordinated
// model assets, entry page and all non-navigation requests cache-first.
const researchPages=new Set([
  'variants-audit.html','archive-search.html','archive-search-en.html',
  'history.html','history-en.html'
].map(file=>new URL(file,self.registration.scope).href));
async function addBatch(cache,urls) {
  const load=()=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
  try {await load()} catch {
    await new Promise(resolve=>setTimeout(resolve,400));
    await load();
  }
}
async function fillMissing(target,batchSize) {
  const cache=await caches.open(cacheName);
  const saved=new Set((await cache.keys()).map(request=>request.url));
  const missing=[...target].filter(url=>!saved.has(url));
  for(let offset=0;offset<missing.length;offset+=batchSize){
    const batch=missing.slice(offset,offset+batchSize);
    await addBatch(cache,batch);
    const done=target.size-missing.length+offset+batch.length;
    for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
      client.postMessage({type:'exhibition-cache-progress',done,total:target.size});
    }
  }
}
// Archive files are optional and may be large. Save each independently so a
// failed member cannot discard a successful neighbour or interrupt the rest.
async function fillArchive() {
  const cache=await caches.open(cacheName);
  const saved=new Set((await cache.keys()).map(request=>request.url));
  const missing=[...archiveAssets].filter(url=>!saved.has(url));
  let done=archiveAssets.size-missing.length;
  const failed=[];
  for(const url of missing){
    try {
      await addBatch(cache,[url]);
      done++;
    } catch(error) {
      failed.push({file:new URL(url).pathname.split('/').pop(),reason:error?.name==='QuotaExceededError'?'quota':'unavailable'});
      if(error?.name==='QuotaExceededError') break;
    }
    for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
      client.postMessage({type:'exhibition-cache-progress',done,total:archiveAssets.size});
    }
  }
  return {saved:done===archiveAssets.size,profile:'archive-glb',done,total:archiveAssets.size,failed};
}
async function installCopy() {
  // The current exhibition is the default. Older downloadable GLB files are
  // explicitly optional and stay available online when not saved.
  await fillMissing(coreAssets,16);
  // Keep release 215 and the cached archive. Refresh the changed entry and
  // exhibit pages and the QR-enabled comparison PDF on devices with an already complete core.
  // Refresh the English film entry; leave the unchanged English PDF in the existing cache.
  // Refresh the three presentation entries to expose the offline ZIP; the ZIP itself is an explicit download, not a core cache asset.
  // Refresh the comparison HTML to expose the ranked observation chart, retaining the same CSV, model assets and cache.
  // Refresh the archive HTML for the 127-row score filter; the original CSV is unchanged.
  // Refresh the archive HTML for the printable expert review and excluded photo; revised provenance CSV is a new core asset.
  // Refresh already saved historical research views and their filter so new links work offline; index includes the comparison preview.
  const refreshed=['offline-save.js','index.html','showcase.html','variants-audit.html','en.html','likeness.html','downloads/mobot-visual-comparison-a4.pdf','downloads/mobot-compare-offline.html','downloads/mobot-compare-offline-en.html','history.html','history-en.html','evidence-gaps.html','kuzin-review.html','archive-search.html','archive-search-en.html','archive-duplicates.html','source-provenance.js'];
  await addBatch(await caches.open(cacheName),refreshed.map(file=>new URL(file,self.registration.scope).href));
}
// Read-only inventory of the active release. Do not create an empty cache,
// fetch any resources or confuse optional GLB files with the exhibition core.
async function cacheInventory() {
  const exists=(await caches.keys()).includes(cacheName);
  const saved=new Set(exists?(await (await caches.open(cacheName)).keys()).map(request=>request.url):[]);
  const count=target=>({present:[...target].filter(url=>saved.has(url)).length,total:target.size});
  return {type:'exhibition-cache-status-v1',release,exists,core:count(coreAssets),archive:count(archiveAssets)};
}
self.addEventListener('message',event=>{
  if(!event.ports[0])return;
  if(event.data==='exhibition-cache-status-v1'){
    event.waitUntil(cacheInventory().then(
      result=>event.ports[0].postMessage(result),
      ()=>event.ports[0].postMessage({type:'exhibition-cache-status-v1',error:true})
    ));
    return;
  }
  if(event.data==='exhibition-release'){event.ports[0].postMessage({release});return;}
  const target=event.data==='refresh-exhibition'?coreAssets:event.data==='cache-archive-glb'?archiveAssets:null;
  if(!target)return;
  const work=target===archiveAssets?fillArchive():fillMissing(coreAssets,16).then(()=>({saved:true,profile:'exhibition'}));
  event.waitUntil(work.then(
    result=>event.ports[0].postMessage(result),
    ()=>event.ports[0].postMessage({saved:false})
  ));
});
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    await installCopy();
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()) if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
    await self.clients.claim();
  })());
});
// A cached MP4 must support media-element byte-range requests for offline playback.
async function cachedVideoRange(response,range) {
  const blob=await response.blob(),size=blob.size;
  const rejected=()=>new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size,'Accept-Ranges':'bytes'}});
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if(!match || (!match[1]&&!match[2]) || size===0)return rejected();
  const first=match[1]?Number(match[1]):null,last=match[2]?Number(match[2]):null;
  if((first!==null&&!Number.isSafeInteger(first))||(last!==null&&!Number.isSafeInteger(last)))return rejected();
  const start=first===null?Math.max(0,size-last):first;
  const end=first===null?size-1:last===null?size-1:Math.min(last,size-1);
  if(start<0||start>=size||end<start)return rejected();
  const type=response.headers.get('Content-Type')||'video/mp4';
  return new Response(blob.slice(start,end+1,type),{status:206,headers:{
    'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${size}`
  }});
}
// The research archive receives frequent independent source corrections. Do not
// require a new worker release to see its latest published HTML. Keep all
// other exhibition assets on the coherent cache-first path.
async function latestResearchArchive(cache,key,request,cached) {
  const controller=new AbortController();
  const timer=cached?setTimeout(()=>controller.abort(),2500):null;
  try {
    const response=await fetch(request.url,{cache:'no-cache',signal:controller.signal});
    if(timer!==null)clearTimeout(timer);
    if(response.status===200&&!response.redirected&&/^text\/html\b/i.test(response.headers.get('content-type')||'')){
      // A full quota must never hide a successfully retrieved current page.
      try {await cache.put(key,response.clone());} catch {}
      return response;
    }
    return cached||response;
  } catch(error) {
    if(cached)return cached;
    throw error;
  } finally {if(timer!==null)clearTimeout(timer);}
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);url.search='';url.hash='';
  const key=request.mode==='navigate'&&(url.href===self.registration.scope||url.href===entry)?entry:url.href;
  if(!assets.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(key);
    if(researchPages.has(key)&&request.mode==='navigate')return latestResearchArchive(cache,key,request,cached);
    const range=request.headers?.get('range');
    if(cached&&range&&/\/downloads\/mobot-exhibit-v31-v44(?:-en)?-12s\.mp4$/.test(url.pathname))return cachedVideoRange(cached,range);
    return cached||fetch(request);
  })());
});


