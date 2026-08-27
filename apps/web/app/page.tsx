"use client";

import { useState } from "react";
import { UploadForm } from "@/components/UploadForm";
import { VideoProcessor } from "@/components/VideoProcessor";
import { SystemStatus } from "@/components/SystemStatus";

export default function Home() {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoMime, setVideoMime] = useState("video/mp4");

  return (
    <main className="main-container">
      <h1>
        Unsupervised Action Segmentation and Scene
        <br />
        Understanding in Diverse Instructional Videos
      </h1>

      <SystemStatus />

      <UploadForm
        onUploadComplete={({ videoId: id, videoUrl: url, mimeType }) => {
          setVideoId(id);
          setVideoUrl(url);
          setVideoMime(mimeType ?? "video/mp4");
        }}
      />

      {videoUrl && (
        <video controls className="video-player" src={videoUrl}>
          <source src={videoUrl} type={videoMime} />
          Your browser does not support the video tag.
        </video>
      )}

      {videoId && <VideoProcessor videoId={videoId} />}
    </main>
  );
}
