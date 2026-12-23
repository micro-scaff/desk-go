/**
 * 在同一串行队列执行照片写入、缩略图解码和文件回收。
 */
#import "CountPhoto.h"
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>

/**
 * 每个原生实例独享目录，避免开发重载后旧实例误删新照片。
 */
@implementation CountPhoto {
  NSURL *_directory;
}

/**
 * 按需创建目录，启动清理仅针对 DeskGo 自有拍照目录。
 */
- (instancetype)init
{
  if ((self = [super init])) {
    NSURL *root = [NSFileManager.defaultManager.temporaryDirectory URLByAppendingPathComponent:@"DeskGoCamera"
                                                                               isDirectory:YES];
    _directory = [root URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
  }
  return self;
}

/**
 * 仅为确认后的 JPEG 分配文件名，原子写入避免留下半张照片。
 */
- (NSString *)saveData:(NSData *)data
{
  if (!data.length || ![NSFileManager.defaultManager createDirectoryAtURL:_directory
                                             withIntermediateDirectories:YES attributes:nil error:NULL]) {
    return nil;
  }
  NSString *name = [NSUUID.UUID.UUIDString stringByAppendingPathExtension:@"jpg"];
  NSURL *file = [_directory URLByAppendingPathComponent:name];
  if (![data writeToURL:file options:NSDataWritingAtomic | NSDataWritingFileProtectionComplete error:NULL]) {
    return nil;
  }
  return file.absoluteString;
}

/**
 * 使用规范化的完整 URI 做匹配，拒绝跨目录路径、查询参数和其他协议。
 */
- (NSURL *)ownedFile:(NSString *)uri
{
  NSString *name = [NSURL URLWithString:uri].lastPathComponent;
  if (![name.pathExtension isEqualToString:@"jpg"] ||
      ![[NSUUID alloc] initWithUUIDString:name.stringByDeletingPathExtension]) {
    return nil;
  }
  NSURL *candidate = [_directory URLByAppendingPathComponent:name];
  return [candidate.absoluteString isEqualToString:uri] ? candidate : nil;
}

/**
 * ImageIO 在解码时限制长边，颜色空间统一到 sRGB 后剔除每像素的填充字节。
 */
- (NSDictionary *)readPixels:(NSString *)uri
{
  NSURL *file = [self ownedFile:uri];
  if (!file) {
    return nil;
  }
  CGImageSourceRef source = CGImageSourceCreateWithURL((__bridge CFURLRef)file, NULL);
  if (!source) {
    return nil;
  }
  NSDictionary *options = @{
    (__bridge NSString *)kCGImageSourceCreateThumbnailFromImageAlways: @YES,
    (__bridge NSString *)kCGImageSourceCreateThumbnailWithTransform: @YES,
    (__bridge NSString *)kCGImageSourceThumbnailMaxPixelSize: @640
  };
  CGImageRef thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)options);
  CFRelease(source);
  if (!thumbnail) {
    return nil;
  }

  size_t width = CGImageGetWidth(thumbnail);
  size_t height = CGImageGetHeight(thumbnail);
  CGColorSpaceRef colorSpace = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef bitmap = CGBitmapContextCreate(NULL, width, height, 8, width * 4, colorSpace,
                                             kCGImageAlphaNoneSkipLast | kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(colorSpace);
  if (!bitmap) {
    CGImageRelease(thumbnail);
    return nil;
  }
  CGContextDrawImage(bitmap, CGRectMake(0, 0, width, height), thumbnail);
  CGImageRelease(thumbnail);
  const uint8_t *pixels = CGBitmapContextGetData(bitmap);
  NSMutableData *rgb = [NSMutableData dataWithLength:width * height * 3];
  uint8_t *output = rgb.mutableBytes;
  for (size_t index = 0; index < width * height; ++index) {
    memcpy(output + index * 3, pixels + index * 4, 3);
  }
  CGContextRelease(bitmap);
  return @{@"width": @(width), @"height": @(height), @"rgb": [rgb base64EncodedStringWithOptions:0]};
}

/**
 * 文件已被系统回收时仍允许会话继续。
 */
- (BOOL)removePhoto:(NSString *)uri
{
  NSURL *file = [self ownedFile:uri];
  if (!file) {
    return NO;
  }
  NSError *error = nil;
  return [NSFileManager.defaultManager removeItemAtURL:file error:&error] || error.code == NSFileNoSuchFileError;
}

/**
 * 只删除本实例目录，异常退出遗留目录在下次启动时清理。
 */
- (void)clear
{
  [NSFileManager.defaultManager removeItemAtURL:_directory error:NULL];
}

@end
