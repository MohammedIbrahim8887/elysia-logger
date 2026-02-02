/**
 * Normalize a path by:
 * 1. Removing query strings
 * 2. Removing trailing slashes (except root)
 * 3. Ensuring it starts with /
 */
function normalizePath(path: string): string {
  // Remove query string if present
  const queryIndex = path.indexOf('?');
  if (queryIndex !== -1) {
    path = path.slice(0, queryIndex);
  }
  
  // Ensure path starts with /
  if (!path.startsWith('/')) {
    path = '/' + path;
  }
  
  // Remove trailing slash unless it's the root
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  
  return path;
}

/**
 * Convert a pattern with wildcards to a regex pattern
 * 
 * Pattern rules:
 * - slash test -> exact match
 * - slash test slash star -> matches test with single segment
 * - slash test slash double star -> matches test recursively
 * - supports wildcards in middle of pattern
 */
function patternToRegex(pattern: string): RegExp {
  // Normalize the pattern (remove query strings, etc.)
  let normalized = normalizePath(pattern);
  
  // Split by / to process segments
  const segments = normalized.split('/').filter(s => s.length > 0);
  
  // Build regex pattern segment by segment
  let regexParts: string[] = ['^'];
  
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    
    if (!segment) continue;
    
    if (segment === '**') {
      // ** matches zero or more path segments
      // If it's at the end, match everything remaining
      // If it's in the middle, we need to handle it specially
      if (i === segments.length - 1) {
        // At the end: match zero or more segments
        regexParts.push('(?:/.*)?');
      } else {
        // In the middle: we need to handle this case
        // For now, treat it as matching one or more segments
        regexParts.push('(?:/.*)?');
      }
    } else if (segment === '*') {
      // * matches exactly one path segment
      regexParts.push('/[^/]+');
    } else {
      // Regular segment - escape special regex characters
      const escapedSegment = segment
        .replace(/\\/g, '\\\\')
        .replace(/\./g, '\\.')
        .replace(/\*/g, '\\*')
        .replace(/\+/g, '\\+')
        .replace(/\?/g, '\\?')
        .replace(/\^/g, '\\^')
        .replace(/\$/g, '\\$')
        .replace(/\{/g, '\\{')
        .replace(/\}/g, '\\}')
        .replace(/\(/g, '\\(')
        .replace(/\)/g, '\\)')
        .replace(/\[/g, '\\[')
        .replace(/\]/g, '\\]')
        .replace(/\|/g, '\\|');
      regexParts.push('/' + escapedSegment);
    }
  }
  
  regexParts.push('$');
  
  // Handle edge case: empty pattern (just "/")
  if (segments.length === 0) {
    return new RegExp('^\\/?$');
  }
  
  // Create the regex
  return new RegExp(regexParts.join(''));
}

/**
 * Check if a path matches any of the ignore patterns
 * 
 * @param path - The path to check (e.g., "/test", "/api/users/123")
 * @param patterns - Array of patterns to match against (e.g., ["/health", "/test/**"])
 * @returns true if the path should be ignored (matches any pattern)
 */
export function shouldIgnorePath(path: string, patterns: string[] | undefined): boolean {
  if (!patterns || patterns.length === 0) {
    return false;
  }
  
  const normalizedPath = normalizePath(path);
  
  for (const pattern of patterns) {
    const regex = patternToRegex(pattern);
    if (regex.test(normalizedPath)) {
      return true;
    }
  }
  
  return false;
}
