import React, { useState } from "react";
import { UploadCloud, X, Image as ImageIcon, FileVideo } from "lucide-react";
import "./upload.css";

const UploadZone = ({ onFileSelect, selectedFile, onRemove, isLoading }) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const isVideo = selectedFile?.type?.startsWith("video/");
  const isImage = selectedFile?.type?.startsWith("image/");

  const handleDragOver = (e) => {
    e.preventDefault();

    if (isLoading) return;

    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);

    if (isLoading) return;

    const file = e.dataTransfer.files?.[0];

    if (!file) return;

    const validImage = file.type.startsWith("image/");
    const validVideo = file.type.startsWith("video/");

    if (validImage || validVideo) {
      onFileSelect(file);
    }
  };

  const handleFileInput = (e) => {
    if (isLoading) return;

    const file = e.target.files?.[0];

    if (!file) return;

    const validImage = file.type.startsWith("image/");
    const validVideo = file.type.startsWith("video/");

    if (validImage || validVideo) {
      onFileSelect(file);
    }

    // Allow selecting the same file again
    e.target.value = "";
  };

  return (
    <div className="upload-zone-container">
      {!selectedFile ? (
        <label
          htmlFor="traffic-media"
          className={`upload-dropzone ${
            isDragOver ? "upload-dropzone-active" : ""
          } ${isLoading ? "upload-dropzone-disabled" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <UploadCloud
            className={`upload-dropzone-icon ${
              isDragOver ? "upload-dropzone-icon-active" : ""
            }`}
          />

          <p className="upload-dropzone-title">
            Click to upload or drag and drop
          </p>

          <p className="upload-dropzone-subtitle">
            Traffic Surveillance Image or Video
          </p>

          <p className="upload-dropzone-formats">
            Images: JPG, JPEG, PNG, WEBP
            <br />
            Videos: MP4, AVI, MOV, MKV, WEBM
          </p>

          <input
            id="traffic-media"
            type="file"
            accept="image/*,video/*"
            onChange={handleFileInput}
            disabled={isLoading}
            hidden
          />
        </label>
      ) : (
        <div className="upload-preview">
          <div className="upload-preview-header">
            <span className="upload-preview-label">Selected Media</span>

            <button
              type="button"
              onClick={onRemove}
              className="upload-preview-remove"
              disabled={isLoading}
              aria-label="Remove selected file"
            >
              <X />
            </button>
          </div>

          <div className="upload-preview-body">
            <div className="upload-preview-thumb">
              {isImage ? (
                <img
                  src={URL.createObjectURL(selectedFile)}
                  alt="Preview"
                  className="upload-preview-thumb-img"
                />
              ) : isVideo ? (
                <video
                  src={URL.createObjectURL(selectedFile)}
                  className="upload-preview-thumb-img"
                  muted
                />
              ) : (
                <div className="upload-preview-file-icon">
                  <ImageIcon />
                </div>
              )}
            </div>

            <div>
              <p className="upload-preview-filename">{selectedFile.name}</p>

              <p className="upload-preview-filesize">
                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
              </p>

              <div className="upload-preview-tag">
                {isVideo ? (
                  <FileVideo className="upload-preview-tag-icon" />
                ) : (
                  <ImageIcon className="upload-preview-tag-icon" />
                )}

                {isVideo ? "Video Analysis" : "Pre-analysis View"}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadZone;
