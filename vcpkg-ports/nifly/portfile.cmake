vcpkg_check_linkage(ONLY_STATIC_LIBRARY)

vcpkg_from_github(
    OUT_SOURCE_PATH SOURCE_PATH
    REPO ousnius/nifly
    REF 108d7d6168aae5dbbc4bd7169b70fbdc8fa5f515
    SHA512 fd5d2811318e8b8c89dfe8c6c199bff30c349eaeb7a6aa48731b8b1e35b63e58a629f5c4cc3f42f0d1984a24f71a58ee289edafd34712b6ac18a81f559afd16c
    HEAD_REF main
)

vcpkg_cmake_configure(
    SOURCE_PATH "${SOURCE_PATH}"
    OPTIONS
        -DBUILD_TESTING=OFF
)
vcpkg_cmake_install()

file(REMOVE_RECURSE
    "${CURRENT_PACKAGES_DIR}/debug/include"
    "${CURRENT_PACKAGES_DIR}/debug/share"
    "${CURRENT_PACKAGES_DIR}/cmake"
)

file(WRITE "${CURRENT_PACKAGES_DIR}/share/${PORT}/niflyConfig.cmake"
    "include(\"\${CMAKE_CURRENT_LIST_DIR}/nifly-targets.cmake\")\n")

file(WRITE "${CURRENT_PACKAGES_DIR}/share/${PORT}/nifly-targets.cmake" [=[
get_filename_component(PACKAGE_PREFIX_DIR "${CMAKE_CURRENT_LIST_DIR}/../.." ABSOLUTE)

if(NOT TARGET nifly)
    add_library(nifly STATIC IMPORTED)
    set_target_properties(nifly PROPERTIES
        IMPORTED_CONFIGURATIONS RELEASE
        IMPORTED_LOCATION_RELEASE "${PACKAGE_PREFIX_DIR}/lib/${CMAKE_STATIC_LIBRARY_PREFIX}nifly${CMAKE_STATIC_LIBRARY_SUFFIX}"
        INTERFACE_INCLUDE_DIRECTORIES "${PACKAGE_PREFIX_DIR}/include/nifly;${PACKAGE_PREFIX_DIR}/include"
        INTERFACE_COMPILE_FEATURES "cxx_std_17"
    )
endif()
]=])

vcpkg_install_copyright(FILE_LIST "${SOURCE_PATH}/LICENSE")