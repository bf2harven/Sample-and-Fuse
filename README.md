# Sample&Fuse: Enhancing Feed-Forward 3D Gaussian Splatting Renders with Per-Ray Depth Distributions

[![arXiv](https://img.shields.io/badge/arXiv-2612.13496-b31b1b.svg)](https://arxiv.org/abs/2612.13496)
[![Project Page](https://img.shields.io/badge/Project-Page-blue)](https://bf2harven.github.io/Sample-and-Fuse/)
[![Hugging Face Papers](https://img.shields.io/badge/%F0%9F%A4%97%20Hugging%20Face-Paper-yellow)](https://huggingface.co/papers/2612.13496)
[![PDF](https://img.shields.io/badge/PDF-arXiv-red)](https://arxiv.org/pdf/2612.13496)

Aaron Olender\*, Roni Itkin\*, Ishay Be'ery, Ianir Ideses, Sagie Benaim†, Eli Alshan†<br>
Amazon Prime Video · Hebrew University of Jerusalem<br>
<sub>\* Equal contribution · † Equal supervision</sub>

## Overview

Sample&Fuse is a lightweight, backbone-agnostic rendering enhancement framework for feed-forward 3D Gaussian Splatting that leverages per-ray depth distributions to sample and fuse information from input views, without per-scene optimization.

- **Key idea:** along each target ray, the Gaussians' compositing weights define a distribution over candidate depths. Sample&Fuse samples the input views at several depths drawn from it and learns, per pixel, how to fuse the sampled colors with the render.
- **Plug-and-play:** one network trained on renders of one feed-forward model improves unseen backbones without retraining, reducing their LPIPS by 38% on average.
- **Zero-shot:** transfers to new datasets and 4K renders.

## Code Release

Code release is pending legal approval. Stay tuned!

## Citation

If you find this work useful, please cite:

```bibtex
@article{olender2026samplefuse,
  title   = {Sample\&Fuse: Enhancing Feed-Forward 3D Gaussian Splatting Renders with Per-Ray Depth Distributions},
  author  = {Olender, Aaron and Itkin, Roni and Be'ery, Ishay and Ideses, Ianir and Benaim, Sagie and Alshan, Eli},
  journal = {arXiv preprint arXiv:2612.13496},
  year    = {2026}
}
```

**Keywords:** 3D Gaussian Splatting · feed-forward 3DGS · novel view synthesis · sparse-view reconstruction · render enhancement · depth distributions · plug-and-play
