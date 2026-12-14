function parsePrivateKeyValue(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.includes('\\n') ? trimmed.replace(/\\n/g, '\n') : trimmed;
}

function getFaydaConfig() {
  const liveFlag = String(process.env.ENABLE_FAYDA_LIVE || 'false').toLowerCase() === 'true';
  const clientId = (process.env.FAYDA_CLIENT_ID || '').trim();
  const privateKey = parsePrivateKeyValue(process.env.FAYDA_PRIVATE_KEY || '');
  const keyId = (process.env.FAYDA_KEY_ID || '').trim() || undefined;
  const appBase = (
    process.env.APP_BASE_URL ||
    process.env.PUBLIC_BASE_URL ||
    'http://localhost:4000'
  ).replace(/\/+$/, '');

  const authorizationEndpoint = (
    process.env.FAYDA_AUTHORIZATION_ENDPOINT || 'https://esignet.ida.fayda.et/authorize'
  ).trim();
  const tokenEndpoint = (
    process.env.FAYDA_TOKEN_ENDPOINT || 'https://esignet.ida.fayda.et/v1/esignet/oauth/v2/token'
  ).trim();
  const userinfoEndpoint = (
    process.env.FAYDA_USERINFO_ENDPOINT || 'https://esignet.ida.fayda.et/v1/esignet/oidc/userinfo'
  ).trim();
  const jwksUri = (
    process.env.FAYDA_JWKS_URI || 'https://esignet.ida.fayda.et/.well-known/jwks.json'
  ).trim();
  const publicKey = parsePrivateKeyValue(process.env.FAYDA_PUBLIC_KEY || '');
  const redirectUri = (
    process.env.FAYDA_REDIRECT_URI || `${appBase}/api/auth/fayda/callback`
  ).trim();
  const scope = (process.env.FAYDA_SCOPE || 'openid profile email phone').trim();
  const acrValues = (
    process.env.FAYDA_ACR_VALUES ||
    'mosip:idp:acr:generated-code mosip:idp:acr:biometrics mosip:idp:acr:static-code'
  ).trim();
  const requireUserInfoSig =
    String(process.env.FAYDA_REQUIRE_USERINFO_SIG || 'true').toLowerCase() !== 'false';

  const configured = Boolean(clientId && privateKey);
  const enabled = liveFlag && configured;

  return {
    enabled,
    liveFlag,
    configured,
    clientId,
    privateKey,
    keyId,
    authorizationEndpoint,
    tokenEndpoint,
    userinfoEndpoint,
    jwksUri,
    publicKey,
    redirectUri,
    scope,
    acrValues,
    requireUserInfoSig,
  };
}

function getFaydaStatus() {
  const cfg = getFaydaConfig();
  return {
    enabled: cfg.enabled,
    liveFlag: cfg.liveFlag,
    configured: cfg.configured,
    provider: 'VERIFAYDA_2_0',
    comingSoonTitle: 'Verify with Fayda — Coming Soon!',
    comingSoonMessage:
      'Verify with Fayda — Coming Soon! Automated Fayda digital ID verification is currently being integrated. For now, please continue entering your details manually below.',
  };
}

module.exports = {
  getFaydaConfig,
  getFaydaStatus,
  parsePrivateKeyValue,
};
