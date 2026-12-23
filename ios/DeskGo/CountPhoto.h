/**
 * 封装单次拍摄的私有文件及分析缩略图，只允许访问当前相机会话。
 */
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface CountPhoto : NSObject

/**
 * 保存方向正确的照片用于本次预览，写入失败时不返回路径。
 */
- (nullable NSString *)saveData:(NSData *)data;

/**
 * 按照三端约定返回正向 RGB888 缩略图，避免向 JS 传递原图像素。
 */
- (nullable NSDictionary *)readPixels:(NSString *)uri;

/**
 * 只移除本会话分配的照片，重复释放同一文件也视为成功。
 */
- (BOOL)removePhoto:(NSString *)uri;

/**
 * 模块销毁时统一清空本次会话的临时目录。
 */
- (void)clear;

@end

NS_ASSUME_NONNULL_END
