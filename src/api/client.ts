import type {
  VideoItemDto,
  HomeRecommendationsDto,
  SubscriptionFeedDto,
  SearchResultDto,
  SearchHistoryDto,
  LibraryVideoDto,
  PlaylistDto,
  ChannelPageDto,
  CommentDto,
  CommentsPageDto,
  PublicPlaylistDto,
  SavedPlaylistDto,
  NotificationsDto,
  UnreadCountDto,
  BlockedItemDto,
  DeArrowDto,
  StreamDto,
  UserProfileDto,
  AccountDto,
  ServiceDto,
  SessionResponse,
  GuestResponse,
  DeviceStartResponse,
  InstanceDto,
  BulletCommentsDto,
  ProgressDto,
  ChannelPlaylistsDto,
  RecommenderSettingsDto,
} from '../types/dto'

export class ApiError extends Error {
  status: number
  code?: string
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

interface RequestOptions {
  method?: string
  body?: unknown
  query?: Record<string, string | null | undefined>
  anonymous?: boolean
  headers?: Record<string, string>
}

export class ApiClient {
  baseUrl: string
  private accessToken: string | null = null

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
  }

  setToken(token: string | null) {
    this.accessToken = token
  }

  getToken(): string | null {
    return this.accessToken
  }

  buildUrl(path: string, query?: Record<string, string | null | undefined>): string {
    const url = new URL(`${this.baseUrl}/api/${path.replace(/^\/+/, '')}`)
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value != null) url.searchParams.set(key, value)
      }
    }
    return url.toString()
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = 'GET', body, query, anonymous = false, headers = {} } = options
    const url = this.buildUrl(path, query)
    const reqHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    }
    if (!anonymous && this.accessToken) {
      reqHeaders['Authorization'] = `Bearer ${this.accessToken}`
    }
    const response = await fetch(url, {
      method,
      headers: reqHeaders,
      body: body != null ? JSON.stringify(body) : undefined,
      credentials: 'include',
    })
    if (!response.ok) {
      let errorBody: { message?: string; code?: string } = {}
      try {
        errorBody = await response.json()
      } catch {
        errorBody = { message: response.statusText }
      }
      throw new ApiError(response.status, errorBody.message || `HTTP ${response.status}`, errorBody.code)
    }
    if (response.status === 204) return undefined as T
    const text = await response.text()
    if (!text) return undefined as T
    return JSON.parse(text) as T
  }

  async get<T>(path: string, query?: Record<string, string | null | undefined>, anonymous = false): Promise<T> {
    return this.request<T>(path, { method: 'GET', query, anonymous })
  }

  async post<T>(path: string, body?: unknown, query?: Record<string, string | null | undefined>): Promise<T> {
    return this.request<T>(path, { method: 'POST', body, query })
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PUT', body })
  }

  async delete<T>(path: string, query?: Record<string, string | null | undefined>): Promise<T> {
    return this.request<T>(path, { method: 'DELETE', query })
  }

  // Auth API
  async login(email: string, password: string): Promise<string> {
    const res = await this.post<SessionResponse>('auth/login', { email, password })
    return res.accessToken
  }

  async register(email: string, password: string, name: string): Promise<string> {
    const res = await this.post<SessionResponse>('auth/register', { email, password, name })
    return res.accessToken
  }

  async guest(): Promise<string> {
    const res = await this.post<GuestResponse>('auth/guest')
    return res.token
  }

  async refresh(): Promise<string> {
    const res = await this.post<SessionResponse>('auth/refresh')
    return res.accessToken
  }

  async deviceStart(deviceName: string): Promise<DeviceStartResponse> {
    return this.post<DeviceStartResponse>('auth/device/start', { deviceName })
  }

  async deviceToken(deviceCode: string): Promise<{ status: number; accessToken?: string; code?: string }> {
    try {
      const res = await this.post<SessionResponse>('auth/device/token', { deviceCode })
      return { status: 200, accessToken: res.accessToken }
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) {
        return { status: 400, code: e.code }
      }
      throw e
    }
  }

  async logout(): Promise<void> {
    await this.post('auth/logout')
  }

  // User/Profile API
  async me(): Promise<UserProfileDto> {
    return this.get<UserProfileDto>('auth/me')
  }

  async account(): Promise<AccountDto> {
    return this.get<AccountDto>('profile/account')
  }

  // Home / Recommendations
  async homeRecommendations(limit = 30, cursor?: string | null, service = 0): Promise<HomeRecommendationsDto> {
    return this.get<HomeRecommendationsDto>('recommendations/home', {
      service: String(service),
      limit: String(limit),
      cursor: cursor ?? undefined,
    })
  }

  async recommenderSettings(): Promise<RecommenderSettingsDto> {
    return this.get<RecommenderSettingsDto>('recommendations/settings')
  }

  async shorts(limit = 20): Promise<HomeRecommendationsDto> {
    return this.get<HomeRecommendationsDto>('recommendations/shorts', { service: '0', limit: String(limit) })
  }

  // Subscriptions
  async subscriptionsFeed(limit = 24, cursor?: string | null): Promise<SubscriptionFeedDto> {
    return this.get<SubscriptionFeedDto>('subscriptions/feed', {
      limit: String(limit),
      cursor: cursor ?? undefined,
    })
  }

  // Trending
  async trending(service = 0): Promise<VideoItemDto[]> {
    return this.get<VideoItemDto[]>('trending', { service: String(service) })
  }

  // Services
  async services(): Promise<ServiceDto[]> {
    return this.get<ServiceDto[]>('services')
  }

  // Search
  async search(query: string, service = 0, filter?: string | null, nextPage?: string | null): Promise<SearchResultDto> {
    return this.get<SearchResultDto>('search', {
      q: query,
      service: String(service),
      contentFilter: filter ?? undefined,
      nextpage: nextPage ?? undefined,
    })
  }

  async searchHistory(): Promise<SearchHistoryDto[]> {
    return this.get<SearchHistoryDto[]>('search-history')
  }

  async suggestions(query: string): Promise<string[]> {
    return this.get<string[]>('suggestions', { query, service: '0' })
  }

  // Library
  async history(limit = 60, offset = 0): Promise<LibraryVideoDto[]> {
    return this.get<LibraryVideoDto[]>('history', { limit: String(limit), offset: String(offset) })
  }

  async liked(): Promise<LibraryVideoDto[]> {
    return this.get<LibraryVideoDto[]>('favorites')
  }

  async disliked(): Promise<LibraryVideoDto[]> {
    try {
      return await this.get<LibraryVideoDto[]>('dislikes')
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return []
      throw e
    }
  }

  async watchLater(): Promise<LibraryVideoDto[]> {
    return this.get<LibraryVideoDto[]>('watch-later')
  }

  async playlists(): Promise<PlaylistDto[]> {
    return this.get<PlaylistDto[]>('playlists')
  }

  async playlist(id: string): Promise<PlaylistDto> {
    return this.get<PlaylistDto>(`playlists/${id}`)
  }

  async savedPlaylists(): Promise<SavedPlaylistDto[]> {
    return this.get<SavedPlaylistDto[]>('saved-playlists')
  }

  // Library writes
  async like(videoUrl: string): Promise<void> {
    await this.post(`favorites/${encodeURIComponent(videoUrl)}`)
  }

  async removeLike(videoUrl: string): Promise<void> {
    await this.delete(`favorites/${encodeURIComponent(videoUrl)}`)
  }

  async dislike(videoUrl: string): Promise<void> {
    await this.post(`dislikes/${encodeURIComponent(videoUrl)}`)
  }

  async removeDislike(videoUrl: string): Promise<void> {
    await this.delete(`dislikes/${encodeURIComponent(videoUrl)}`)
  }

  async addWatchLater(videoUrl: string): Promise<void> {
    await this.post('watch-later', { url: videoUrl })
  }

  async removeWatchLater(videoUrl: string): Promise<void> {
    await this.delete(`watch-later/${encodeURIComponent(videoUrl)}`)
  }

  async subscribe(channelUrl: string): Promise<void> {
    await this.post('subscriptions', { url: channelUrl })
  }

  async unsubscribe(channelUrl: string): Promise<void> {
    await this.delete('subscriptions', { url: channelUrl })
  }

  async addToPlaylist(playlistId: string, videoUrl: string): Promise<void> {
    await this.post(`playlists/${playlistId}/videos`, { url: videoUrl })
  }

  async removeFromPlaylist(playlistId: string, videoUrl: string): Promise<void> {
    await this.delete(`playlists/${playlistId}/videos/${encodeURIComponent(videoUrl)}`)
  }

  async savePlaylist(url: string): Promise<void> {
    await this.post('saved-playlists', { url })
  }

  async removeSavedPlaylist(id: string): Promise<void> {
    await this.delete(`saved-playlists/${id}`)
  }

  async addHistory(videoUrl: string): Promise<void> {
    await this.post('history', { url: videoUrl })
  }

  async saveProgress(videoUrl: string, positionMs: number): Promise<void> {
    await this.put('progress', { url: videoUrl, positionMs })
  }

  async progress(videoUrl: string): Promise<ProgressDto | null> {
    try {
      return await this.get<ProgressDto>(`progress/${encodeURIComponent(videoUrl)}`)
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null
      throw e
    }
  }

  // Channels & Playlists
  async channelPage(url: string, nextPage?: string | null, sort?: string | null): Promise<ChannelPageDto> {
    return this.post<ChannelPageDto>('channel/page', { url, nextpage: nextPage ?? null, sort: sort ?? null })
  }

  async channelPlaylists(url: string, nextPage?: string | null): Promise<ChannelPlaylistsDto> {
    return this.get<ChannelPlaylistsDto>('channel/playlists', { url, nextpage: nextPage ?? undefined })
  }

  async publicPlaylist(url: string, nextPage?: string | null): Promise<PublicPlaylistDto> {
    return this.get<PublicPlaylistDto>('playlist', { url, nextpage: nextPage ?? undefined })
  }

  // Comments
  async comments(videoUrl: string, nextPage?: string | null): Promise<CommentsPageDto> {
    return this.get<CommentsPageDto>('comments', { url: videoUrl, nextpage: nextPage ?? undefined })
  }

  async commentReplies(videoUrl: string, repliesPage: string): Promise<CommentsPageDto> {
    return this.get<CommentsPageDto>('comments/replies', { url: videoUrl, repliesPage })
  }

  // Notifications
  async notifications(): Promise<NotificationsDto> {
    return this.get<NotificationsDto>('notifications')
  }

  async unreadNotifications(): Promise<UnreadCountDto> {
    return this.get<UnreadCountDto>('notifications/unread-count')
  }

  async markNotificationsRead(): Promise<void> {
    await this.post('notifications/read-all', {})
  }

  // DeArrow
  async deArrow(videoId: string): Promise<DeArrowDto> {
    return this.get<DeArrowDto>('dearrow', { videoId })
  }

  // Blocked
  async blockedChannels(): Promise<BlockedItemDto[]> {
    return this.get<BlockedItemDto[]>('blocked/channels')
  }

  async blockedVideos(): Promise<BlockedItemDto[]> {
    return this.get<BlockedItemDto[]>('blocked/videos')
  }

  // Bullet comments (Bilibili/NicoNico)
  async bulletComments(videoUrl: string): Promise<BulletCommentsDto> {
    return this.get<BulletCommentsDto>('bullet-comments', { url: videoUrl })
  }

  // Streams
  async streamFor(videoUrl: string, anonymous = false): Promise<StreamDto> {
    const source = detectSource(videoUrl)
    let endpoint: string
    let query: Record<string, string>
    switch (source) {
      case 'youtube':
        endpoint = 'streams/youtube/sabr'
        query = { url: videoUrl, liveSabr: 'true' }
        break
      case 'bilibili':
        endpoint = 'streams/bilibili'
        query = { url: videoUrl }
        break
      case 'niconico':
        endpoint = 'streams/niconico'
        query = { url: videoUrl }
        break
      default:
        endpoint = 'streams/plugin'
        query = { url: videoUrl }
    }
    return this.request<StreamDto>(endpoint, { method: 'GET', query, anonymous })
  }

  async streamBootstrap(videoUrl: string, anonymous = false): Promise<StreamDto> {
    return this.get<StreamDto>('streams/youtube/sabr/bootstrap', { url: videoUrl, liveSabr: 'true' }, anonymous)
  }

  // Settings
  async getSettings(): Promise<Record<string, unknown>> {
    return this.get<Record<string, unknown>>('settings')
  }

  async updateSettings(patch: Record<string, unknown>): Promise<void> {
    await this.put('settings', patch)
  }

  // Instance discovery
  async instanceInfo(): Promise<InstanceDto> {
    return this.get<InstanceDto>('instance', {}, true)
  }

  // SSE Live Chat
  liveChatUrl(videoUrl: string): string {
    return this.buildUrl('live-chat', { url: videoUrl })
  }
}

export function detectSource(videoUrl: string): 'youtube' | 'bilibili' | 'niconico' | 'unknown' {
  try {
    const host = new URL(videoUrl).hostname.toLowerCase()
    if (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com') ||
        host === 'youtube-nocookie.com' || host.endsWith('.youtube-nocookie.com')) return 'youtube'
    if (host === 'bilibili.com' || host.endsWith('.bilibili.com') || host === 'b23.tv') return 'bilibili'
    if (host === 'nicovideo.jp' || host.endsWith('.nicovideo.jp') || host === 'nico.ms') return 'niconico'
  } catch {
    // not a URL
  }
  return 'unknown'
}
