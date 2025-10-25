import AgoraRTM from 'agora-rtm-sdk';

export interface UserMetadata {
  uid: string | number;
  displayName: string;
  isScreenSharing?: boolean;
}

export interface RTMConfig {
  appId: string;
  userId: string;
  channelName: string;
  displayName: string;
  token?: string; // Optional token
}

export class AgoraRTMManager {
  private config: RTMConfig;
  private rtmClient: any;
  private userMetadataMap: Map<string | number, UserMetadata> = new Map();
  private onUserMetadataUpdate?: (metadata: Map<string | number, UserMetadata>) => void;
  private onNoteLockChange?: (lock: { userId: string | null; displayName: string | null; isLocked: boolean }) => void;
  private onNoteUpdate?: (content: string, userId: string) => void;

  constructor(config: RTMConfig) {
    this.config = config;
  }

  async initialize(
    onUserMetadataUpdate: (metadata: Map<string | number, UserMetadata>) => void,
    onNoteLockChange?: (lock: { userId: string | null; displayName: string | null; isLocked: boolean }) => void,
    onNoteUpdate?: (content: string, userId: string) => void
  ) {
    this.onUserMetadataUpdate = onUserMetadataUpdate;
    this.onNoteLockChange = onNoteLockChange;
    this.onNoteUpdate = onNoteUpdate;

    try {
      // Create RTM client - handle both export styles
      let RTMConstructor;
      if (AgoraRTM && typeof AgoraRTM === 'object' && 'RTM' in AgoraRTM) {
        RTMConstructor = (AgoraRTM as { RTM: any }).RTM;
      } else {
        RTMConstructor = AgoraRTM;
      }

      this.rtmClient = new RTMConstructor(this.config.appId, this.config.userId);

      // Set up event listeners
      this.setupEventListeners();

      // Login to RTM with or without token
      console.log('Attempting RTM login...');
      console.log('App ID:', this.config.appId);
      console.log('User ID:', this.config.userId);
      console.log('Token provided:', !!this.config.token);
      
      if (this.config.token) {
        await this.rtmClient.login({ token: this.config.token });
      } else {
        // Try without token (testing mode)
        await this.rtmClient.login();
      }
      
      console.log('✅ RTM login successful');

      // Subscribe to channel - remove withMetadata as storage service isn't available
      const subscribeOptions = {
        withMessage: true,
        withPresence: true,
        // withMetadata: true, // Removed - requires storage service
      };

      await this.rtmClient.subscribe(this.config.channelName, subscribeOptions);
      console.log('✅ RTM channel subscription successful');

      // Publish own metadata after a short delay
      setTimeout(() => {
        this.publishOwnMetadata();
      }, 500);

      return true;
    } catch (error: any) {
      console.error('❌ RTM initialization error:', error);
      console.error('Error code:', error?.code);
      console.error('Error message:', error?.message);
      console.error('Error details:', error);
      return false;
    }
  }

  private setupEventListeners() {
    // Handle messages
    this.rtmClient.addEventListener('message', (event: any) => {
      console.log('RTM message received:', event);

      try {
        const metadata = JSON.parse(event.message);
        if (metadata.type === 'USER_METADATA') {
          this.updateUserMetadata(event.publisher, metadata.data);
        }
        else if (metadata.type === 'NOTE_LOCK_ACQUIRED') {
          if (this.onNoteLockChange) {
            this.onNoteLockChange({
              userId: metadata.data.userId,
              displayName: metadata.data.displayName,
              isLocked: true
            });
          }
        }
        else if (metadata.type === 'NOTE_LOCK_RELEASED') {
          if (this.onNoteLockChange) {
            this.onNoteLockChange({
              userId: null,
              displayName: null,
              isLocked: false
            });
          }
        }
        else if (metadata.type === 'NOTE_UPDATE') {
          if (this.onNoteUpdate) {
            this.onNoteUpdate(metadata.data.content, metadata.data.userId);
          }
        }
      } catch (error) {
        console.error('Error parsing RTM message:', error);
      }
    });

    // Handle presence events
    this.rtmClient.addEventListener('presence', (event: any) => {
      console.log('RTM presence event:', event);

      if (event.eventType === 'SNAPSHOT') {
        console.log('Snapshot - publishing metadata');
        this.publishOwnMetadata();
      } else if (event.eventType === 'REMOTE_JOIN') {
        console.log(`User ${event.publisher} joined`);
        setTimeout(() => {
          this.publishOwnMetadata();
        }, 100);
      } else if (event.eventType === 'REMOTE_LEAVE') {
        console.log(`User ${event.publisher} left`);
        this.userMetadataMap.delete(event.publisher);
        this.notifyUpdate();
      }
    });

    // Handle status changes
    this.rtmClient.addEventListener('status', (event: any) => {
      console.log('RTM status:', event.state, 'reason:', event.reason);
    });
  }

  private async publishOwnMetadata() {
    const metadata: UserMetadata = {
      uid: this.config.userId,
      displayName: this.config.displayName,
      isScreenSharing: false,
    };

    this.updateUserMetadata(this.config.userId, metadata);

    const payload = {
      type: 'USER_METADATA',
      data: metadata,
    };
    const message = JSON.stringify(payload);

    const publishOptions = {
      channelType: 'MESSAGE',
    };

    try {
      const result = await this.rtmClient.publish(
        this.config.channelName,
        message,
        publishOptions
      );
      console.log('✅ Published metadata:', metadata, result);
    } catch (error) {
      console.error('❌ Error publishing metadata:', error);
    }
  }

  async updateScreenSharingStatus(isScreenSharing: boolean) {
    const metadata: UserMetadata = {
      uid: this.config.userId,
      displayName: this.config.displayName,
      isScreenSharing,
    };

    this.updateUserMetadata(this.config.userId, metadata);

    const payload = {
      type: 'USER_METADATA',
      data: metadata,
    };
    const message = JSON.stringify(payload);

    const publishOptions = {
      channelType: 'MESSAGE',
    };

    try {
      const result = await this.rtmClient.publish(
        this.config.channelName,
        message,
        publishOptions
      );
      console.log('Updated screen sharing:', isScreenSharing, result);
    } catch (error) {
      console.error('Error updating screen sharing:', error);
    }
  }

  private updateUserMetadata(userId: string | number, metadata: UserMetadata) {
    this.userMetadataMap.set(userId, metadata);
    this.notifyUpdate();
  }

  private notifyUpdate() {
    if (this.onUserMetadataUpdate) {
      this.onUserMetadataUpdate(new Map(this.userMetadataMap));
    }
  }

  getUserMetadata(userId: string | number): UserMetadata | undefined {
    return this.userMetadataMap.get(userId);
  }

  getAllUserMetadata(): Map<string | number, UserMetadata> {
    return new Map(this.userMetadataMap);
  }

  async acquireNoteLock(displayName: string) {
    const message = JSON.stringify({
      type: 'NOTE_LOCK_ACQUIRED',
      data: { 
        userId: this.config.userId, 
        displayName,
        timestamp: Date.now()
      }
    });

    const publishOptions = {
      channelType: 'MESSAGE',
    };

    try {
      const result = await this.rtmClient.publish(
        this.config.channelName,
        message,
        publishOptions
      );
      console.log('Note lock acquired:', result);
    } catch (error) {
      console.error('Error acquiring note lock:', error);
    }
  }

  async releaseNoteLock() {
    const message = JSON.stringify({
      type: 'NOTE_LOCK_RELEASED',
      data: { 
        userId: this.config.userId,
        timestamp: Date.now()
      }
    });

    const publishOptions = {
      channelType: 'MESSAGE',
    };

    try {
      const result = await this.rtmClient.publish(
        this.config.channelName,
        message,
        publishOptions
      );
      console.log('Note lock released:', result);
    } catch (error) {
      console.error('Error releasing note lock:', error);
    }
  }

  async sendNoteUpdate(content: string) {
    const message = JSON.stringify({
      type: 'NOTE_UPDATE',
      data: { 
        content,
        userId: this.config.userId,
        timestamp: Date.now()
      }
    });

    const publishOptions = {
      channelType: 'MESSAGE',
    };

    try {
      await this.rtmClient.publish(
        this.config.channelName,
        message,
        publishOptions
      );
      console.log('Note update sent');
    } catch (error) {
      console.error('Error sending note update:', error);
    }
  }

  async cleanup() {
    try {
      if (this.rtmClient) {
        await this.rtmClient.unsubscribe(this.config.channelName);
        await this.rtmClient.logout();
        console.log('RTM cleanup successful');
      }
    } catch (error) {
      console.error('RTM cleanup error:', error);
    }
  }
}