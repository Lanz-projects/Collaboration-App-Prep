import { Avatar, AvatarFallback } from './ui/avatar';

interface VideoFeedProps {
  userName: string;
  isLocalUser?: boolean;
  isMuted?: boolean;
  isCameraOff?: boolean;
}

export function VideoFeed({ userName, isLocalUser = false, isMuted = false, isCameraOff = false }: VideoFeedProps) {
  const initials = userName.split(' ').map(n => n[0]).join('').toUpperCase();
  
  return (
    <div className="relative bg-muted rounded-lg overflow-hidden aspect-video">
      {isCameraOff ? (
        <div className="w-full h-full flex items-center justify-center">
          <Avatar className="w-16 h-16">
            <AvatarFallback className="text-lg">{initials}</AvatarFallback>
          </Avatar>
        </div>
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center">
          <span className="text-muted-foreground">Video Feed</span>
        </div>
      )}
      
      <div className="absolute bottom-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-sm">
        {userName} {isLocalUser && '(You)'}
      </div>
      
      {isMuted && (
        <div className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.617.814L4.5 13.5H2a1 1 0 01-1-1v-5a1 1 0 011-1h2.5l3.883-3.314a1 1 0 011.617.814zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.414A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
          </svg>
        </div>
      )}
    </div>
  );
}