# 21st.dev motion primitives (shared)

Single home for adapted [21st.dev](https://21st.dev) motion UI used by fm-web and fm-admin.

| Path | Consumers |
|------|-----------|
| `public/` | Folkets Meninger public site (`Web*` exports; shims in `components/motion/web/`) |
| `research/` | Admin Research hub (`Research*` exports; stubs in `components/admin/motion/`) |
| `admin/` | fm-admin dashboards (`Admin*` exports; stubs in `components/admin/animated/`) |
| `licenses/` | Vendor MIT/Apache license texts |

Admin-only chrome (tabs, skeletons, hub nav, accordion, …) stays under `components/admin/motion/` or `components/admin/animated/`.