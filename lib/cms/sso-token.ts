/** Canonical re-export for fm-web / fm-admin (implementation lives in fm-cms). */
export {
  FM_CMS_SSO_MAX_FUTURE_SKEW_SEC,
  FM_CMS_SSO_MAX_TTL_SEC,
  createCmsSsoToken,
  normalizeCmsSsoEmail,
  verifyCmsSsoToken,
  type CmsSsoTokenPayload,
  type CreateCmsSsoTokenArgs,
  type VerifyCmsSsoTokenArgs,
  type VerifyCmsSsoTokenResult,
} from '../../cms/src/lib/cmsSsoToken';