export type CmsGlobalSeoConfig = {
  enabled?: boolean
  ignoredPathPrefixes?: string[]
  ignoredPaths?: string[]
  drupalRouteNames?: string[]
  lang?: string
  socialImage?: {
    enabled?: boolean
    format?: string
    height?: number
    quality?: number
    version?: string
    width?: number
  }
}
