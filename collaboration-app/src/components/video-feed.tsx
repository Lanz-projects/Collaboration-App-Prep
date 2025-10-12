import { Avatar, AvatarFallback } from "./ui/avatar";
import { MicOff } from "lucide-react";

interface VideoFeedProps {
  userName: string;
  isLocalUser?: boolean;
  isMuted?: boolean;
  isCameraOff?: boolean;
  uid?: string | number; // Agora UID for video container
}

export function VideoFeed({
  userName,
  isLocalUser = false,
  isMuted = false,
  isCameraOff = false,
  uid,
}: VideoFeedProps) {
  const initials = userName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  return (
    <div className="relative bg-gray-900 rounded-lg overflow-hidden aspect-video">
      {isCameraOff ? (
        // Show avatar when camera is off
        <div className="w-full h-full flex items-center justify-center bg-gray-800">
          <Avatar className="w-16 h-16">
            <AvatarFallback className="text-lg bg-blue-600 text-white">
              {initials}
            </AvatarFallback>
          </Avatar>
        </div>
      ) : (
        // Video container for Agora to render into
        <div
          id={`user-${uid}`}
          className="w-full h-full bg-black"
          style={{ width: "100%", height: "100%" }}
        />
      )}

      {/* User name label */}
      <div className="absolute bottom-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs font-medium">
        {userName} {isLocalUser && "(You)"}
      </div>

      {/* Muted indicator */}
      {isMuted && (
        <div className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full">
          <MicOff className="w-3.5 h-3.5" />
        </div>
      )}
    </div>
  );
}
