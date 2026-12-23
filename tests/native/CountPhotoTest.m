/**
 * 在装有 Apple 命令行工具的 macOS 上测试 iOS 共用的 ImageIO 与私有文件代码。
 * 不调用 UIKit 相机，不读取用户图片。
 */
#import "CountPhoto.h"
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>

/**
 * 构造横向四象限 JPEG，每个象限的颜色能同时检查方向和通道顺序。
 */
static NSData *sample(int orientation)
{
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGContextRef context = CGBitmapContextCreate(NULL, 1280, 640, 8, 1280 * 4, space,
                                               kCGImageAlphaNoneSkipLast | kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(space);
  for (int index = 0; index < 4; ++index) {
    CGContextSetRGBFillColor(context, index == 0 || index == 3, index == 1 || index == 3,
                             index == 2 || index == 3, 1);
    CGContextFillRect(context, CGRectMake(640 * (index % 2), 320 * (1 - index / 2), 640, 320));
  }
  CGImageRef image = CGBitmapContextCreateImage(context);
  CGContextRelease(context);
  NSMutableData *data = [NSMutableData data];
  CGImageDestinationRef output = CGImageDestinationCreateWithData((__bridge CFMutableDataRef)data,
                                                                   CFSTR("public.jpeg"), 1, NULL);
  NSDictionary *metadata = @{(__bridge NSString *)kCGImagePropertyOrientation: @(orientation)};
  CGImageDestinationAddImage(output, image, (__bridge CFDictionaryRef)metadata);
  NSCAssert(CGImageDestinationFinalize(output), @"写入测试图失败");
  CFRelease(output);
  CGImageRelease(image);
  return data;
}

/**
 * 在每个区域的中心检查颜色，避开 JPEG 边界压缩伪影。
 */
static NSString *quadrants(NSDictionary *frame, BOOL rotated)
{
  NSInteger width = [frame[@"width"] integerValue];
  NSInteger height = [frame[@"height"] integerValue];
  NSCAssert(width == (rotated ? 320 : 640) && height == (rotated ? 640 : 320), @"方向或缩放错误");
  NSData *data = [[NSData alloc] initWithBase64EncodedString:frame[@"rgb"] options:0];
  NSCAssert(data.length == width * height * 3, @"RGB 通道长度错误");
  NSMutableString *result = [NSMutableString string];
  for (int index = 0; index < 4; ++index) {
    NSInteger x = width * (1 + 2 * (index % 2)) / 4;
    NSInteger y = height * (1 + 2 * (index / 2)) / 4;
    const uint8_t *pixel = (const uint8_t *)data.bytes + 3 * (y * width + x);
    int rgb = 4 * (pixel[0] > 128) + 2 * (pixel[1] > 128) + (pixel[2] > 128);
    [result appendFormat:@"%c", "?BG?R??W"[rgb]];
  }
  return result;
}

/**
 * 验证八种 EXIF 方向、坏图、重复清理与不同会话的访问隔离。
 */
int main(void)
{
  @autoreleasepool {
    CountPhoto *photos = [CountPhoto new];
    CountPhoto *other = [CountPhoto new];
    NSArray *expected = @[@"RGBW", @"GRWB", @"WBGR", @"BWRG", @"RBGW", @"BRWG", @"WGBR", @"GWRB"];
    @try {
      for (int index = 0; index < 8; ++index) {
        NSString *uri = [photos saveData:sample(index + 1)];
        NSCAssert(uri && ![other readPixels:uri] && ![other removePhoto:uri], @"会话未隔离");
        NSString *actual = quadrants([photos readPixels:uri], index >= 4);
        NSCAssert([actual isEqual:expected[index]], @"方向 %d 的排列不正确，实际为 %@", index + 1, actual);
        NSCAssert([photos removePhoto:uri] && [photos removePhoto:uri], @"释放应当幂等");
        NSCAssert(![NSFileManager.defaultManager fileExistsAtPath:[NSURL URLWithString:uri].path], @"文件未删除");
      }
      NSString *broken = [photos saveData:[@"broken" dataUsingEncoding:NSUTF8StringEncoding]];
      NSCAssert(broken && ![photos readPixels:broken], @"损坏图片不能参与计数");
      [photos clear];
      NSCAssert(![NSFileManager.defaultManager fileExistsAtPath:[NSURL URLWithString:broken].path], @"退出清理失败");
      puts("ImageIO 八种方向、RGB 缩放、损坏文件和会话清理通过。");
    } @finally {
      [photos clear];
      [other clear];
    }
  }
  return 0;
}
