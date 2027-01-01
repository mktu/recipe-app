import type { AuthMetadataOptions } from '@modelcontextprotocol/server'
import { MCP_PATH, type McpConfig } from '@/lib/mcp/config'
import { CLIENT_AUTH_METHODS } from './clients'
import { MCP_SCOPE } from './tokens'

export function buildMetadata({ appUrl }: McpConfig): AuthMetadataOptions {
  const clientAuthMethods = [...CLIENT_AUTH_METHODS]
  return {
    resourceServerUrl: new URL(appUrl + MCP_PATH),
    resourceName: 'RecipeHub',
    scopesSupported: [MCP_SCOPE],
    dangerouslyAllowInsecureIssuerUrl: process.env.NODE_ENV === 'development',
    oauthMetadata: {
      issuer: appUrl,
      authorization_endpoint: `${appUrl}/api/mcp/oauth/authorize`,
      token_endpoint: `${appUrl}/api/mcp/oauth/token`,
      registration_endpoint: `${appUrl}/api/mcp/oauth/register`,
      revocation_endpoint: `${appUrl}/api/mcp/oauth/revoke`,
      scopes_supported: [MCP_SCOPE],
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: clientAuthMethods,
      revocation_endpoint_auth_methods_supported: clientAuthMethods,
    },
  }
}
