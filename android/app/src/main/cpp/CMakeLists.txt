cmake_minimum_required(VERSION 3.22.1)
project("whisper_jni" LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Path to whisper.cpp source (download separately — see docs/DEPLOYMENT.md)
set(WHISPER_DIR "${CMAKE_SOURCE_DIR}/whisper.cpp")

# Whisper.cpp core sources
set(WHISPER_SOURCES
    ${WHISPER_DIR}/whisper.cpp
    ${WHISPER_DIR}/ggml.c
    ${WHISPER_DIR}/ggml-alloc.c
    ${WHISPER_DIR}/ggml-backend.c
    ${WHISPER_DIR}/ggml-quants.c
)

# Build whisper as a static library
add_library(whisper STATIC ${WHISPER_SOURCES})
target_include_directories(whisper PUBLIC ${WHISPER_DIR})
target_compile_definitions(whisper PRIVATE
    GGML_USE_CPU
)

# Optimization flags
target_compile_options(whisper PRIVATE
    -O3
    -ffast-math
    -funroll-loops
    -fPIC
)

# ARM NEON support
if(${ANDROID_ABI} STREQUAL "arm64-v8a")
    target_compile_definitions(whisper PRIVATE GGML_USE_CPU_ARM_NEON)
    target_compile_options(whisper PRIVATE -mcpu=generic+fp+simd)
elseif(${ANDROID_ABI} STREQUAL "armeabi-v7a")
    target_compile_options(whisper PRIVATE -mfpu=neon -mfloat-abi=softfp)
endif()

# JNI bridge library
add_library(whisper_jni SHARED whisper_jni.cpp)
target_include_directories(whisper_jni PRIVATE ${WHISPER_DIR})
target_link_libraries(whisper_jni
    whisper
    android
    log
)
