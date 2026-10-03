const { v2: cloudinary } = require("cloudinary");
const env = require("./env");

const { cloudName, apiKey, apiSecret, folder } = env.cloudinary;

const isConfigured = Boolean(cloudName && apiKey && apiSecret);

if (isConfigured) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true, // always return https:// URLs
  });
}

// One place that defines where each kind of image lives in the media library.
const FOLDERS = {
  products: `${folder}/products`,
  reviews: `${folder}/reviews`,
  brand: `${folder}/brand`,
};

module.exports = { cloudinary, isConfigured, cloudName, folder, FOLDERS };
